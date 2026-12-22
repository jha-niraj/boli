import { boliConfigured, turnContextMessage, type ModelMessage } from '@repo/ai'
import { KURA_TOOLS_TOKENS } from '@/lib/ai/tool-specs'
import { db, and, eq } from '@repo/db'
import { aiConversations, aiMessages } from '@repo/db/schema'
import { BOLI_CHAT, costMicro } from '@repo/boli'
import { ROUTES } from '@/lib/navigation'
import { getSession } from '@/lib/session'
import { canUseProduct } from '@repo/boli/workspace-access'
import { getCurrentWorkspaceFor } from '@/lib/workspace'
import { chargeInference, hasBalance } from '@/lib/platform/credits'
import { checkRateLimit } from '@/lib/platform/ratelimit'
import { buildHistory, conversationRows, estimateTokens, titleFrom } from '@/lib/ai/conversations'
import { asKuraSettings } from '@/lib/ai/settings'
import { KURA_ERROR_MESSAGES } from '@/lib/ai/errors'
import { asParts } from '@/lib/ai/parts'
import { isTypedYes, openCardOf, pressReply, type PressReply } from '@/lib/ai/cards'
import { runApproved, type ActionResultView } from '@/lib/ai/actions'
import { kuraBotsFor } from '@/lib/ai/bots'
import { turnContext } from '@/lib/ai/context'
import { loadPromptMemory, memoryBlock } from '@/lib/ai/memory'
import { KURA_TOOL_RULES } from '@/lib/ai/system-prompt'
import { buildTools } from '@/lib/ai/tools'
import { listsFromParts } from '@/lib/ai/tool-kit'
import { detectScript, scriptInstruction } from '@repo/jawaf/script'
import { runKuraTurn } from '@/lib/ai/turn'
import { kuraIntent, preferredReplyScript } from '@/lib/ai/intent'
import { addTurn, asSummary, mergeOldest, MAX_LINES, summaryBlock, summaryFromRows, type KuraConversationSummary } from '@/lib/ai/summary'
import { encodeFrame, type KuraBotRef, type KuraCard, type KuraErrorCode, type KuraFrame, type KuraPart, type KuraUsage } from '@/lib/ai/protocol'
import type { KuraBotOption } from '@/lib/ai/types'
import { kuraChatBodySchema } from '@/schemas/kura-chat'

/**
 * POST /api/ai/chat - one turn of Kura, streamed as NDJSON frames (lib/ai/protocol.ts). Runs ONLY on our own open model
 * (`boli-chat` on llama-server via `getBoliChatModel()`), never a closed model.
 *
 * Inline, the person waits: session -> rate limit -> balance -> (a card press: the card is closed ONCE and its stored
 * change runs) -> the user message is stored -> the model runs with tools (lib/ai/turn.ts) -> the reply is stored ->
 * the turn is charged (`chargeInference`, source 'kura', idempotent on the assistant message id) -> `usage` -> `done`.
 * Money is never left to `after()`.
 *
 * A PRESS ON A CARD (`action: { cardId, choice }`, or a plain typed "yes" / "haan" / "ho" under one open confirm card):
 * the card must be open on the latest assistant message, and the update only lands on the parts that were read, so of
 * two presses one wins and the other gets 409. The change that runs is the one STORED with the card by the server
 * (lib/ai/actions.ts), never anything from the browser or the model; the model is told how it ended in the per-turn
 * context.
 *
 * Status codes the page turns into designed states: 401 signed out, 402 out of credits (`href` + `actionLabel` to
 * Billing), 404 the chat is gone (the page starts fresh and resends once), 409 the card was already decided, 429 too
 * many requests, 503 the model is not configured. A model that is down mid-turn sends an `error` frame (`offline`).
 */

const json = (status: number, code: KuraErrorCode | 'auth' | 'not_found' | 'forbidden' | 'conflict', message: string, extra?: Record<string, unknown>) =>
    Response.json({ code, message, ...extra }, { status })

/** inference_request.error_code uses the API's OpenAI-style codes, so Usage reads one vocabulary. */
const API_ERROR_CODE: Record<KuraErrorCode, string> = {
    offline: 'model_unavailable',
    invalid: 'invalid_request',
    rate: 'rate_limit_exceeded',
    credits: 'insufficient_quota',
    unknown: 'server_error',
}

/** Steps a turn may take (tool rounds + the answer). Small: a 4B model, a 16,384-token context. */
const MAX_STEPS = 5
/** The tool list's size as the model sees it (lib/ai/tool-specs.ts measures it). */
const TOOLS_TOKENS = KURA_TOOLS_TOKENS
/** Where Kura runs - the page line of the per-turn context. */
const PAGE = 'Kura chat'

const ref = (b: KuraBotOption | null): KuraBotRef | null => (b ? { id: b.id, name: b.name } : null)
const isDev = process.env.NODE_ENV !== 'production'

/** What the person last typed (a press stores `[I pressed ...]`; its `display` is the button). */
function lastTypedText(rows: { role: string; content: string; display: string | null }[]): string {
    for (let i = rows.length - 1; i >= 0; i--) {
        const r = rows[i]!
        if (r.role === 'user' && !r.content.startsWith('[')) return r.content
    }
    return ''
}

export async function POST(req: Request): Promise<Response> {
    const s = await getSession()
    if (!s) return json(401, 'auth', 'Your session ended. Sign in again.')
    const parsed = kuraChatBodySchema.safeParse(await req.json().catch(() => null))
    if (!parsed.success) return json(400, 'invalid', 'That message could not be read.')
    const body = parsed.data
    const me = s.user
    const settings = asKuraSettings(body.settings)

    if (!boliConfigured()) return json(503, 'offline', KURA_ERROR_MESSAGES.offline)
    const rate = await checkRateLimit(me.id)
    if (!rate.ok) {
        return json(429, 'rate', `Too many messages this minute. Try again in ${rate.retryAfterSec}s.`, { retryAfterSec: rate.retryAfterSec })
    }
    // The turn runs in, and charges, the CURRENT workspace (lib/workspace.ts); Kura access is needed there.
    const ws = await getCurrentWorkspaceFor(me.id)
    if (!canUseProduct(ws, 'kura')) return json(403, 'forbidden', `You do not have access to Kura in ${ws.name}. Ask its owner, or switch workspace.`)

    // The conversation: an id from the client is only used if it is this person's. The bots are this workspace's,
    // gated with Jawaf access (none without it).
    let conversationId = body.conversationId ?? null
    const [funded, bots, historyRows] = await Promise.all([
        hasBalance(ws.id),
        kuraBotsFor(ws),
        conversationId ? conversationRows(me.id, ws.id, conversationId) : Promise.resolve(null),
    ])
    if (!funded) {
        return json(402, 'credits', KURA_ERROR_MESSAGES.credits, { href: `${ROUTES.billing}?tab=plans`, actionLabel: 'Add credits' })
    }
    let title = 'New chat'
    if (conversationId) {
        if (!historyRows) return json(404, 'not_found', 'That chat could not be found.')
        title = historyRows.title
    }

    // The chip: a bot id from the browser is used only when it is one of this workspace's bots the person can use.
    let bot: KuraBotOption | null = body.botId ? bots.find((b) => b.id === body.botId) ?? null : null
    let botChanged = false

    // ── A press on a card (or a typed yes under one open confirm card) closes it exactly once. ──
    let press: PressReply | null = null
    let pressedCardId: string | null = null
    let outcome: ActionResultView | null = null
    const lastAssistant = [...(historyRows?.rows ?? [])].reverse().find((r) => r.role === 'assistant') ?? null
    const lastParts = lastAssistant ? asParts(lastAssistant.parts) : []
    let pressed: { card: KuraCard } | null = null
    if (body.action) {
        const found = lastParts.find((p): p is Extract<KuraPart, { type: 'card' }> => p.type === 'card' && p.card.id === body.action?.cardId)
        if (!lastAssistant || !found || found.state !== 'open') return json(409, 'conflict', 'That was already decided.')
        press = pressReply(found.card, body.action.choice)
        if (!press) return json(409, 'conflict', 'That choice is not on the card any more.')
        pressed = { card: found.card }
    } else if (body.message && isTypedYes(body.message)) {
        const open = openCardOf(lastParts)
        if (open && open.card.kind === 'confirm') {
            press = pressReply(open.card, 'confirm', body.message)
            pressed = { card: open.card }
        }
    }
    if (press && pressed && lastAssistant && conversationId) {
        const card = pressed.card
        const { state: closedAs, display: said } = press
        pressedCardId = card.id
        const closed = lastParts.map((p) => (p.type === 'card' && p.card.id === card.id ? { ...p, state: closedAs, answer: said.slice(0, 500) } : p))
        const mine = and(eq(aiMessages.id, lastAssistant.id), eq(aiMessages.userId, me.id))
        const won = await db.update(aiMessages).set({ parts: closed })
            .where(and(mine, eq(aiMessages.parts, lastAssistant.parts)))
            .returning({ id: aiMessages.id })
        if (!won.length) return json(409, 'conflict', 'That was already decided.')
        if (press.run && card.action) {
            const done = await runApproved({ userId: me.id, workspace: ws, conversationId }, card.action, press.choice)
            outcome = done
            const switched = done.ok ? done.bot : undefined
            if (switched) {
                bot = bots.find((b) => b.id === switched.id) ?? { id: switched.id, name: switched.name, status: 'draft' }
                botChanged = true
            }
        }
    }

    const userText = press ? press.content : body.message ?? ''
    const display = press && press.display !== press.content ? press.display : null
    // Reply in the person's own script (task 3b). Only a clear Nepali or mixed message gets a line: an English
    // guess must never push a Romanized question into English. A press replies in the script of what they last typed.
    const typedText = press ? lastTypedText(historyRows?.rows ?? []) : userText
    const scriptInfo = typedText ? detectScript(typedText) : null
    const script = scriptInfo?.script ?? 'english'
    // Plain English (3+ words, not one Nepali word) also gets its line, so an English question after a Romanized chat
    // is answered in English (browser pass 2026-12-17: it carried the earlier script over).
    const plainEnglish = script === 'english' && !!scriptInfo && scriptInfo.romanizedShare === 0 && (typedText?.match(/[a-z]+/gi)?.length ?? 0) >= 3
    // Romanized: their own words are the example to match (a description alone lost to English tool results, build 3).
    const romanizedExample = script === 'romanized' && typedText ? ` Write it in Latin letters the way they wrote: "${typedText.replace(/\s+/g, ' ').trim().slice(0, 80)}".` : ''
    // What they asked Kura to remember (task 19), read AFTER a press so a "Remember" pressed now counts this turn. Late
    // context only, never the frozen prefix. Never throws (a failure is "nothing remembered").
    const remembered = await loadPromptMemory({ userId: me.id, workspace: ws })
    const memory = memoryBlock(remembered)
    // A reply language they asked Kura to keep wins over the script guessed from this one message (task 21).
    const kept = preferredReplyScript(remembered.preferences)
    const replyLine = kept
        ? `${kept === 'english' ? 'Reply in English.' : scriptInstruction(kept).replace('the visitor', 'they')} They asked Kura to always reply this way, whatever language they type in.`
        : script !== 'english' ? scriptInstruction(script).replace('the visitor', 'they') + romanizedExample : plainEnglish ? 'Their latest message is in English: reply in English.' : undefined
    const context = turnContext({
        name: me.name,
        workspace: ws.name,
        bot,
        botCount: bots.length,
        page: PAGE,
        reply: replyLine,
        memory,
        outcome: !outcome ? undefined : outcome.ok
            // Worded as a note TO the model: a ready-made sentence here was copied into the reply word for word
            // (testing pass 2026-12-17: "It is already on the screen. Do not show a card for it again.").
            ? `Note for you, never to be repeated: the person pressed the card and it is done (${outcome.text}); the screen already shows the result. Confirm it in one short sentence of your own, and do not propose the same change again.`
            : `The person pressed the card, but Boli refused and NOTHING was changed: ${outcome.text}`,
    })

    const userMessageId = crypto.randomUUID()
    const assistantMessageId = crypto.randomUUID()
    // The turn's time is the user row's own (set here, not by the database), so the running summary's lines of this turn
    // and later never count as "older than the kept exchanges" (lib/ai/summary.ts summaryBlock).
    const turnAt = new Date()
    const userRow = { id: userMessageId, userId: me.id, role: 'user' as const, content: userText, display, context, createdAt: turnAt }
    const created = !conversationId
    if (!conversationId) {
        conversationId = crypto.randomUUID()
        title = titleFrom(userText)
        await db.batch([
            db.insert(aiConversations).values({ id: conversationId, userId: me.id, workspaceId: ws.id, title, settings, botId: bot?.id ?? null }),
            db.insert(aiMessages).values({ ...userRow, conversationId }),
        ])
    } else {
        await db.insert(aiMessages).values({ ...userRow, conversationId })
    }

    // Prompt order for llama-server's cache: tools -> frozen rules + the person's own prompt -> history -> this message
    // -> this turn's context (a late system message).
    const instructions = `${KURA_TOOL_RULES}\n\n# The person's own instructions\n${settings.systemPrompt}`
    // The running summary (task 17): only the last 3 exchanges go word for word, everything older as summary lines in
    // this turn's late context (before the context, so the reply-script line stays last). A chat from before summaries
    // gets one built from its stored rows once; it is saved with this turn.
    const prevSummary: KuraConversationSummary | null = historyRows
        ? asSummary(historyRows.summary) ?? (historyRows.rows.length ? summaryFromRows(historyRows.rows, asParts) : null)
        : null
    const { messages: history, keptFrom } = buildHistory(historyRows?.rows ?? [], {
        fixedTokens: estimateTokens(instructions) + TOOLS_TOKENS,
        // Budgeted with every line (the most the block can be), then sent with only the lines older than the window.
        turnTokens: estimateTokens(userText) + estimateTokens(context) + estimateTokens(summaryBlock(prevSummary, null).text),
        maxTokens: settings.maxTokens,
    })
    const block = summaryBlock(prevSummary, keptFrom)
    const ctxMessage = turnContextMessage(block.text ? `${block.text}\n\n${context}` : context)
    const messages: ModelMessage[] = [...history, { role: 'user', content: userText }, ...(ctxMessage ? [ctxMessage] : [])]
    const promptTokens = estimateTokens(instructions + JSON.stringify(messages)) + TOOLS_TOKENS
    // The lists shown earlier in this chat, so a tool can resolve "row 2" without the model ever seeing an id (task 3b).
    const lists = listsFromParts((historyRows?.rows ?? []).filter((r) => r.role === 'assistant').flatMap((r) => asParts(r.parts)))
    const { tools, state } = buildTools({ userId: me.id, workspace: ws, bots, bot, lists, said: typedText ?? '' })
    const convId = conversationId
    const convTitle = title
    const turnOutcome = outcome

    const stream = new ReadableStream<Uint8Array>({
        async start(controller) {
            const enc = new TextEncoder()
            let open = true
            const emit = (frame: KuraFrame) => {
                if (!open) return
                try { controller.enqueue(enc.encode(encodeFrame(frame))) } catch { open = false }
            }
            emit({ t: 'meta', conversationId: convId, userMessageId, assistantMessageId, title: convTitle })
            if (press && pressedCardId) emit({ t: 'card-closed', cardId: pressedCardId, state: press.state, answer: press.display.slice(0, 500) })
            const outcomePart: KuraPart[] = turnOutcome ? [{ type: 'outcome', outcome: { ok: turnOutcome.ok, text: turnOutcome.text, link: turnOutcome.link } }] : []
            if (turnOutcome) emit({ t: 'outcome', outcome: { ok: turnOutcome.ok, text: turnOutcome.text, link: turnOutcome.link } })
            if (botChanged) emit({ t: 'bot', bot: ref(bot) })

            const started = Date.now()
            const result = await runKuraTurn({
                settings,
                instructions,
                messages,
                tools,
                maxSteps: MAX_STEPS,
                botChosen: bot !== null,
                botActive: () => bot !== null || state.autoBot !== null,
                replyLine,
                cardShown: () => state.cardShown,
                // A press is not typed words: only a typed message can make the first step call a tool (task 21).
                intent: press ? 'free' : kuraIntent(userText ?? ''),
                abortSignal: req.signal,
            }, emit)

            // `choose_bot` with one bot used it silently: the chip follows, and the chat keeps it.
            if (state.autoBot && state.autoBot.id !== bot?.id) {
                bot = state.autoBot
                emit({ t: 'bot', bot: ref(bot) })
            }

            const parts: KuraPart[] = [...outcomePart, ...result.parts]
            const { error, aborted, text } = result
            const answered = !!text || result.parts.some((p) => p.type === 'thought' || p.type === 'tool' || p.type === 'card' || p.type === 'records')
            // After a press the change already happened: the turn is kept whatever the model did (never taken back).
            const keep = answered || !!press
            if (error && !keep) emit({ t: 'error', code: error.code, message: error.message })
            else if (error) {
                const notice = 'The answer was cut off - the model stopped responding.'
                parts.push({ type: 'notice', text: notice })
                emit({ t: 'notice', text: notice })
            }

            // A stopped or broken stream may end without a usage report: count what was sent and streamed instead.
            const thoughtText = result.parts[0]?.type === 'thought' ? result.parts[0].text : ''
            const tokens = result.usage ?? {
                input: answered ? promptTokens : 0,
                output: estimateTokens(text + thoughtText),
                reasoning: estimateTokens(thoughtText),
            }
            const latencyMs = Date.now() - started
            const turnUsage: KuraUsage = {
                inputTokens: tokens.input,
                outputTokens: tokens.output,
                reasoningTokens: tokens.reasoning,
                costMicro: costMicro(BOLI_CHAT, tokens.input, tokens.output),
                ms: latencyMs,
            }
            if (answered) parts.push({ type: 'usage', usage: turnUsage })
            // The model never answered (and nothing was pressed): the question is taken back (the page puts it back for
            // Try again), and a chat this turn created is removed, so History holds no empty chats.
            const failed = !!error && !keep

            // The running summary after this turn: how a pressed card ended, a line per tool step, the hidden note, or
            // "Asked: ..." when there was none of these. Saved with the reply (same round trip).
            const pressLine = turnOutcome
                ? [`${turnOutcome.ok ? 'Done' : 'Not done'}: ${turnOutcome.text}`]
                : press && pressed ? [`${pressed.card.title}: ${press.display}`] : []
            const nextSummary = failed ? null : addTurn(prevSummary, {
                at: turnAt,
                asked: press ? press.display : userText,
                steps: [...pressLine, ...result.steps],
                note: result.note,
            })
            if (isDev) {
                console.info('[kura] turn', {
                    promptTokens: tokens.input,
                    estimated: promptTokens,
                    keptMessages: history.length,
                    summaryLinesSent: block.lines,
                    summaryLines: nextSummary?.lines.length ?? prevSummary?.lines.length ?? 0,
                    turns: nextSummary?.turns ?? prevSummary?.turns ?? 0,
                })
            }

            // Store what the person saw (a Stop keeps its partial text), with the card's stored action and the
            // provider-shaped messages for the next turn. The settings and the bot it ran with are kept on the chat.
            try {
                if (failed && created) {
                    await db.delete(aiConversations).where(and(eq(aiConversations.id, convId), eq(aiConversations.userId, me.id)))
                } else if (failed) {
                    await db.delete(aiMessages).where(and(eq(aiMessages.id, userMessageId), eq(aiMessages.userId, me.id)))
                } else {
                    const touch = db.update(aiConversations).set({ updatedAt: new Date(), settings, botId: bot?.id ?? null, ...(nextSummary ? { summary: nextSummary } : {}) })
                        .where(and(eq(aiConversations.id, convId), eq(aiConversations.userId, me.id)))
                    if (parts.length) {
                        await db.batch([
                            db.insert(aiMessages).values({
                                id: assistantMessageId, conversationId: convId, userId: me.id, role: 'assistant',
                                // A stopped or failed reply after a change still says what was done, for the turns that follow.
                                content: text || turnOutcome?.text || '',
                                parts,
                                modelMessages: result.responseMessages.length ? result.responseMessages : null,
                            }),
                            touch,
                        ])
                    } else {
                        await touch
                    }
                }
            } catch (err) {
                console.error('[kura] could not store the reply', err instanceof Error ? err.message : err)
                if (keep) emit({ t: 'notice', text: 'This reply could not be saved - it will not be in the chat after a refresh.' })
            }

            // Charge inline (money is never in after()). Idempotent on the assistant message id. A failed call is
            // logged at zero cost so Usage shows it.
            let balanceMicro: number | null = null
            try {
                const charged = await chargeInference({
                    id: assistantMessageId,
                    userId: me.id,
                    workspaceId: ws.id,
                    source: 'kura',
                    model: BOLI_CHAT.id,
                    conversationId: failed && created ? undefined : convId,
                    inputTokens: tokens.input,
                    outputTokens: tokens.output,
                    reasoningTokens: tokens.reasoning,
                    latencyMs,
                    firstTokenMs: result.firstTokenAt !== null ? result.firstTokenAt - started : undefined,
                    stream: true,
                    status: failed ? 'error' : 'ok',
                    errorCode: error ? API_ERROR_CODE[error.code] : undefined,
                })
                turnUsage.costMicro = charged.costMicro
                balanceMicro = charged.balanceMicro
            } catch (err) {
                console.error('[kura] could not charge the turn', err instanceof Error ? err.message : err)
            }
            if (answered) emit({ t: 'usage', usage: turnUsage, balanceMicro })
            if (aborted) console.info('[kura] turn stopped by the person')

            // Past MAX_LINES, the oldest half folds into one `earlier` paragraph: one short boli-chat call, awaited here
            // (never left running), charged as Kura usage on this chat. A failure keeps the lines; the next turn tries again.
            if (nextSummary && nextSummary.lines.length > MAX_LINES) {
                try {
                    const mergeStarted = Date.now()
                    const merged = await mergeOldest(nextSummary)
                    if (merged) {
                        await chargeInference({
                            id: crypto.randomUUID(),
                            userId: me.id,
                            workspaceId: ws.id,
                            source: 'kura',
                            model: BOLI_CHAT.id,
                            conversationId: convId,
                            inputTokens: merged.usage.input,
                            outputTokens: merged.usage.output,
                            latencyMs: Date.now() - mergeStarted,
                            stream: false,
                            status: 'ok',
                        })
                        await db.update(aiConversations).set({ summary: merged.summary })
                            .where(and(eq(aiConversations.id, convId), eq(aiConversations.userId, me.id)))
                        if (isDev) console.info('[kura] summary merged', { lines: merged.summary.lines.length, input: merged.usage.input, output: merged.usage.output })
                    }
                } catch (err) {
                    console.error('[kura] could not merge the summary', err instanceof Error ? err.message : err)
                }
            }

            emit({ t: 'done' })
            if (open) { try { controller.close() } catch { /* the client left */ } }
        },
    })

    return new Response(stream, {
        headers: {
            'Content-Type': 'application/x-ndjson; charset=utf-8',
            'Cache-Control': 'no-store',
            'X-Accel-Buffering': 'no',
        },
    })
}
