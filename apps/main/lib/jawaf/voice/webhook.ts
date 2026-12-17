import "server-only"
import { after } from "next/server"
import { db, eq } from "@repo/db"
import { jawafCall } from "@repo/db/schema"
import { verifyWebhookSignature, webhookHeaders } from "@repo/sarvamai"
import { turnsFromWebhook } from "@repo/jawaf/voice/review-turns"
import { sarvamCallWebhookSchema } from "@/schemas/jawaf-call"
import { agentScopeOrNull, copyRecording } from "./call-record"
import { queueCallReview } from "./review"
import { saveCall } from "./save-call"
import { verifyCallToken } from "./call-token"

/**
 * POST /api/jawaf/voice/webhook - Sarvam reports a finished call (plan/main/jawaf/jawaf-voice.md task 6). Only PHONE
 * deployments fire it (a browser call never does; those are fetched, call-record.ts), so today it is ready for later.
 * Behaviour copied from Relay's lib/voice/webhook.ts:
 * - SARVAM_WEBHOOK_SECRET missing -> 503 (the variable's NAME in the server log only);
 * - a wrong or stale signature (HMAC over `timestamp.body`, 5 minutes) -> 401;
 * - the call is found by its interaction id, else by the reference id, else by the call token it carried;
 * - the same save as a browser call, so a replayed delivery saves once (idempotent), then the recording and the review.
 */

const MAX_BODY_BYTES = 2_000_000
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } })

export async function handleJawafVoiceWebhook(request: Request): Promise<Response> {
    const secret = process.env.SARVAM_WEBHOOK_SECRET?.trim()
    if (!secret || secret.startsWith("__")) {
        console.error("[jawaf] voice webhook refused: SARVAM_WEBHOOK_SECRET is not set")
        return json({ success: false, error: "Webhooks are not set up here.", kind: "unknown" }, 503)
    }
    if (Number(request.headers.get("content-length") ?? 0) > MAX_BODY_BYTES) return json({ success: false, error: "The report is too large.", kind: "validation" }, 413)

    const body = await request.text()
    if (body.length > MAX_BODY_BYTES) return json({ success: false, error: "The report is too large.", kind: "validation" }, 413)
    const { signature, timestamp } = webhookHeaders(request.headers)
    if (!(await verifyWebhookSignature({ secret, body, signature, timestamp }))) {
        return json({ success: false, error: "The signature is wrong or too old.", kind: "auth" }, 401)
    }

    let parsedJson: unknown
    try {
        // Postgres cannot store a NUL character in jsonb.
        parsedJson = JSON.parse(body, (_key, v: unknown) => (typeof v === "string" ? v.replaceAll("\0", "") : v))
    } catch {
        return json({ success: false, error: "The report is not JSON.", kind: "validation" }, 400)
    }
    const parsed = sarvamCallWebhookSchema.safeParse(parsedJson)
    if (!parsed.success) return json({ success: false, error: "The report has no call id.", kind: "validation" }, 400)
    const p = parsed.data

    // Another agent's call (the shared key may serve more than one): acknowledged, not stored.
    const scope = agentScopeOrNull()
    if (scope && p.app_id && p.app_id !== scope.appId) return json({ success: true, data: { stored: false } })

    const vars = { ...(p.agent_variables ?? {}), ...(p.final_agent_variables ?? {}) }
    const token = typeof vars.call_token === "string" ? vars.call_token : null
    const call = await findCall(p.interaction_id, p.reference_id ?? null, token)
    if (!call) {
        // A phone call we never started (no row to hang it on). Acknowledged so Sarvam does not retry for nothing.
        console.warn("[jawaf] voice webhook: no call row for this interaction")
        return json({ success: true, data: { stored: false } })
    }

    const saved = await saveCall(call, {
        interactionId: p.interaction_id,
        status: "completed",
        callerPhone: p.user_phone_number ?? null,
        startedAt: p.start_datetime,
        endedAt: p.end_datetime,
        // Sarvam sends 0.0 when it has no length.
        seconds: p.duration || null,
        turns: turnsFromWebhook(p.interaction_transcript ?? []),
        callToken: token,
        raw: parsedJson,
    })
    try {
        after(async () => { await copyRecording({ ...call, interactionId: p.interaction_id }) })
    } catch {
        // No request scope: Conversations' refresh copies it.
    }
    // A replay finds the review done or active and adds nothing.
    if (saved.wroteTranscript || call.reviewStatus === "pending") await queueCallReview(call)
    return json({ success: true, data: { stored: true } })
}

/** The call row by interaction id, else reference id, else the call id inside a valid call token. */
async function findCall(interactionId: string, referenceId: string | null, token: string | null) {
    const [byInteraction] = await db.select().from(jawafCall).where(eq(jawafCall.interactionId, interactionId)).limit(1)
    if (byInteraction) return byInteraction
    if (referenceId) {
        const [byReference] = await db.select().from(jawafCall).where(eq(jawafCall.referenceId, referenceId)).limit(1)
        if (byReference) return byReference
    }
    if (token) {
        let callId: string | null = null
        try {
            // The token's own expiry is not the point here: its signature names the call.
            callId = (await verifyCallToken(token, 0))?.callId ?? null
        } catch {
            callId = null
        }
        if (callId) {
            const [byToken] = await db.select().from(jawafCall).where(eq(jawafCall.id, callId)).limit(1)
            if (byToken) return byToken
        }
    }
    return null
}
