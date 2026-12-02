import "server-only"
import { z } from "zod"
import { and, db, eq } from "@repo/db"
import { jawafBot, jawafConversation, jawafMessage } from "@repo/db/schema"
import { API_ERRORS, MICRO_PER_CREDIT, type ApiErrorCode } from "@repo/boli"
import { JAWAF_LIMITS } from "@repo/boli/jawaf"
import { chargeInference } from "@/lib/platform/credits"
import type { JawafAnswerSource } from "@/types/jawaf"
import { answerQuestion, type EngineHistoryTurn } from "./answer"
import { detectScript } from "./script"
import type { BotRow } from "./bots"
import { canAnswer, chargeAnswer } from "./meter"

/**
 * A Jawaf bot through the public API (plan/repo/polish/jawaf-complete-round.md task I2):
 * `POST /v1/chat/completions` with `model: "jawaf:<slug>"` and an API key of the bot's OWN workspace. The last user
 * message is the question, earlier user / assistant turns are the history; the same answer engine as the public page
 * answers it, and it is billed like the public page (the workspace's free answers this month, then
 * JAWAF_PRICES.answerMicro per answered or not-found reply, `spend:jawaf-answer:<requestId>`), inline.
 *
 * Stored like a visitor chat (owner, 2026-12-03): each call writes a jawaf_conversation (channel "api", grouped under
 * the key) with the question and the answer, so the bot's owner sees API questions in Conversations and Insights;
 * plus the inference_request row (model, tokens, latency, status; cost 0 there, the answer's charge is the ledger
 * entry above).
 * The reply is OpenAI-shaped with Boli's `jawaf` field (status, answered, script, sources). `stream: true` sends the
 * finished answer as one content chunk (visitors never see drafts either: the engine's guards may still drop a
 * sentence), then the finish chunk carrying `jawaf`, the usage chunk when asked, and [DONE].
 */

export const JAWAF_MODEL_PREFIX = "jawaf:"

export function isJawafModel(model: unknown): model is string {
    return typeof model === "string" && model.toLowerCase().startsWith(JAWAF_MODEL_PREFIX)
}

export type ApiKeyContext = { keyId: string; userId: string; workspaceId: string }

function apiError(code: ApiErrorCode, message: string): Response {
    const e = API_ERRORS[code]
    return Response.json({ error: { message, type: e.type, code } }, { status: e.status })
}

const textPart = z.object({ type: z.literal("text"), text: z.string() })
const message = z.object({
    role: z.enum(["system", "developer", "user", "assistant"], { error: "Each message needs a role: system, developer, user or assistant." }),
    content: z.union([z.string(), z.array(textPart).min(1)], { error: "Message content must be a string, or an array of { type: \"text\", text } parts." }),
})
/** Unknown fields (temperature, max_tokens...) are dropped: the bot's own settings decide how it answers. */
const jawafCompletionSchema = z.object({
    model: z.string().max(60),
    messages: z.array(message, { error: "Send messages as an array." }).min(1, "Send at least one message.").max(200, "Send at most 200 messages."),
    stream: z.boolean().optional(),
    stream_options: z.object({ include_usage: z.boolean().optional() }).optional(),
})

const textOf = (c: z.infer<typeof message>["content"]): string => (typeof c === "string" ? c : c.map((p) => p.text).join("\n")).trim()

/** The bot a key may ask: same workspace, by slug. */
async function botFor(workspaceId: string, slug: string): Promise<BotRow | null> {
    if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null
    const [b] = await db.select().from(jawafBot).where(and(eq(jawafBot.slug, slug), eq(jawafBot.workspaceId, workspaceId))).limit(1)
    return b ?? null
}

/** The workspace's live bots as /v1/models entries (`jawaf:<slug>`). */
export async function jawafModelIds(workspaceId: string): Promise<string[]> {
    const rows = await db.select({ slug: jawafBot.slug, status: jawafBot.status, paused: jawafBot.paused }).from(jawafBot).where(eq(jawafBot.workspaceId, workspaceId))
    return rows.filter((r) => r.status === "live" && !r.paused).map((r) => `${JAWAF_MODEL_PREFIX}${r.slug}`)
}

function apiSources(sources: JawafAnswerSource[]) {
    return sources.map((s) => ({
        n: s.n,
        kind: s.kind,
        title: s.title,
        url: s.url && /^https?:\/\//i.test(s.url) ? s.url : null,
        file_name: s.fileName,
        snippet: s.snippet,
    }))
}

export async function jawafCompletion(raw: unknown, key: ApiKeyContext, started: number): Promise<Response> {
    const parsed = jawafCompletionSchema.safeParse(raw)
    if (!parsed.success) {
        const issue = parsed.error.issues[0]
        const where = issue?.path.length ? ` (at ${issue.path.join(".")})` : ""
        return apiError("invalid_request", `${issue?.message ?? "The request is not valid."}${where}`)
    }
    const body = parsed.data
    const model = body.model.toLowerCase()
    const slug = model.slice(JAWAF_MODEL_PREFIX.length)
    const bot = await botFor(key.workspaceId, slug)
    if (!bot) {
        return apiError("not_found", `There is no Jawaf bot "${slug}" in this key's workspace. The model id is shown on Jawaf > Share > API, and the key must belong to the same workspace as the bot.`)
    }
    if (bot.paused) return apiError("invalid_request", `${bot.name} was paused by the Boli team and is not answering. Write to us to turn it back on.`)
    if (bot.status !== "live") return apiError("invalid_request", `${bot.name} is a draft. Go live on Jawaf > Share first (the playground answers drafts).`)

    // The question is the LAST user message; the turns before it are the history (the engine keeps the last few).
    const lastUser = body.messages.map((m) => m.role).lastIndexOf("user")
    if (lastUser === -1) return apiError("invalid_request", "Send the question as a message with role \"user\".")
    const question = textOf(body.messages[lastUser]!.content)
    if (!question) return apiError("invalid_request", "The last user message is empty. Send the question as its content.")
    if (question.length > JAWAF_LIMITS.questionChars) return apiError("invalid_request", `Keep the question under ${JAWAF_LIMITS.questionChars} characters.`)
    const history: EngineHistoryTurn[] = body.messages.slice(0, lastUser)
        .filter((m) => m.role === "user" || m.role === "assistant")
        .map((m) => ({ role: m.role as "user" | "assistant", text: textOf(m.content).slice(0, 2000) }))
        .filter((h) => h.text)
        .slice(-4)

    const stream = body.stream === true
    const meta = { userId: key.userId, workspaceId: key.workspaceId, apiKeyId: key.keyId, source: "api" as const, model, stream }
    const recordError = async (errorCode: ApiErrorCode) => {
        await chargeInference({ ...meta, inputTokens: 0, outputTokens: 0, latencyMs: Date.now() - started, status: "error", errorCode })
            .catch((err: unknown) => console.error("[api] could not record a failed jawaf call", err instanceof Error ? err.message : err))
    }

    // Free answers this month, or credits (the same gate as the public page).
    if (!(await canAnswer(key.workspaceId))) {
        return apiError("insufficient_quota", "This workspace's free Jawaf answers for this month are used and it has no credits left. Add credits on the Billing page, then retry.")
    }

    // Not tied to the caller's signal: an answer already running finishes and is charged (the API's rule).
    let r: Awaited<ReturnType<typeof answerQuestion>>
    try {
        r = await answerQuestion({ bot, question, history })
    } catch (err) {
        console.error("[api] jawaf answer failed", err instanceof Error ? err.message : err)
        await recordError("model_unavailable")
        return apiError("model_unavailable", "The bot could not answer just now. Wait a minute and retry; nothing was charged.")
    }
    if (r.status !== "answered" && r.status !== "not_found") {
        await recordError("model_unavailable")
        return apiError("model_unavailable", "The bot could not answer just now. Wait a minute and retry; nothing was charged.")
    }

    const requestId = crypto.randomUUID()
    let chargedMicro = 0
    try {
        chargedMicro = await chargeAnswer(key.workspaceId, requestId)
    } catch (err) {
        console.error("[api] could not charge a jawaf answer", err instanceof Error ? err.message : err)
    }
    try {
        await chargeInference({
            ...meta, id: requestId, inputTokens: r.tokens.input, outputTokens: r.tokens.output, latencyMs: Date.now() - started, status: "ok",
        })
    } catch (err) {
        console.error("[api] could not record a jawaf call", err instanceof Error ? err.message : err)
    }

    // Stored like a visitor chat (owner, 2026-12-03: businesses must see what was asked through the API too), channel
    // "api", one conversation per call grouped under the key; the API's metadata-only rule does not cover a Jawaf bot,
    // whose owner reads its conversations. A failed write is logged, never turned into an error for the caller.
    try {
        const conversationId = crypto.randomUUID()
        const base = { workspaceId: bot.workspaceId, botId: bot.id, conversationId }
        await db.batch([
            db.insert(jawafConversation).values({
                id: conversationId, workspaceId: bot.workspaceId, botId: bot.id, channel: "api", visitorId: `api:${key.keyId}`,
                script: detectScript(question).script, messageCount: 2,
            }),
            db.insert(jawafMessage).values({ ...base, role: "user", text: question, script: detectScript(question).script }),
            db.insert(jawafMessage).values({
                id: requestId, ...base, role: "assistant", text: r.text, sources: r.sources, answered: r.answered, status: r.status,
                script: r.script, latencyMs: r.latencyMs, inputTokens: r.tokens.input, outputTokens: r.tokens.output, costMicro: chargedMicro,
                retrieval: r.retrieval,
            }),
        ])
    } catch (err) {
        console.error("[api] could not store a jawaf API exchange", err instanceof Error ? err.message : err)
    }

    const created = Math.floor(Date.now() / 1000)
    const id = `chatcmpl-${requestId}`
    const usage = { prompt_tokens: r.tokens.input, completion_tokens: r.tokens.output, total_tokens: r.tokens.input + r.tokens.output }
    const jawaf = {
        status: r.status,
        answered: r.answered,
        script: r.script,
        sources: apiSources(r.sources),
        charged_credits: chargedMicro / MICRO_PER_CREDIT,
    }
    const headers = { "x-boli-request-id": requestId }

    if (!stream) {
        return Response.json({
            id,
            object: "chat.completion",
            created,
            model,
            choices: [{ index: 0, message: { role: "assistant", content: r.text }, finish_reason: "stop" }],
            usage,
            jawaf,
        }, { headers })
    }

    const chunk = (extra: Record<string, unknown>) => `data: ${JSON.stringify({ id, object: "chat.completion.chunk", created, model, ...extra })}\n\n`
    const parts = [
        chunk({ choices: [{ index: 0, delta: { role: "assistant", content: r.text }, finish_reason: null }] }),
        chunk({ choices: [{ index: 0, delta: {}, finish_reason: "stop" }], jawaf }),
        ...(body.stream_options?.include_usage ? [chunk({ choices: [], usage })] : []),
        "data: [DONE]\n\n",
    ]
    return new Response(parts.join(""), {
        headers: { ...headers, "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "no-cache, no-transform" },
    })
}
