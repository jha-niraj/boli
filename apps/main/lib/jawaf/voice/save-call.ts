import "server-only"
import { and, count, db, eq, isNull, or, sql } from "@repo/db"
import { jawafCall, jawafContact, jawafConversation, jawafMessage } from "@repo/db/schema"
import { AppError } from "@repo/errors"
import { recordVendorUsage } from "@repo/billing/vendor-usage"
import { detectScript } from "@repo/jawaf/script"
import type { CallTurn } from "@repo/jawaf/voice/review-turns"
import { normaliseNepalMobile } from "@/schemas/jawaf-public"
import { sarvamCallCost } from "./call-cost"
import { verifyCallToken } from "./call-token"

/**
 * Saving a finished voice call (plan/main/jawaf/jawaf-voice.md task 6), whoever reports it: the browser's hang-up
 * report (lib/jawaf/voice/call-record.ts fetches Sarvam's record), the Conversations page's refresh, or Sarvam's
 * webhook (phone calls, later). Idempotent - a second report of the same call changes nothing it already has:
 * - the interaction id is unique and only ever set once on a row;
 * - the conversation is created with a conditional update (`conversation_id is null`), so two reports at once keep one;
 * - messages are written once, with the conversation (or once later if the first report had no transcript);
 * - the Sarvam meter row is keyed by the interaction id.
 * The caller's number comes only from Sarvam's call context (`user_contact` / `user_phone_number`), never from words.
 */

export type JawafCallRow = typeof jawafCall.$inferSelect

export interface CallReport {
    interactionId: string
    status: "completed" | "failed"
    callerPhone: string | null
    startedAt?: Date
    endedAt?: Date
    seconds?: number | null
    turns: CallTurn[]
    /** The `call_token` variable Sarvam kept with the call: it names the call it was issued for. */
    callToken: string | null
    /** Sarvam's own record, as it came (the transcript's English lives here). */
    raw: unknown
}

export interface SavedCall {
    conversationId: string
    /** True when this report wrote the transcript (the review is due). */
    wroteTranscript: boolean
}

/** A number we can call back: a Nepal mobile as its 10 digits, else a full international number, else nothing. */
function callerPhone(value: string | null | undefined): string | null {
    const raw = (value ?? "").trim()
    if (!raw) return null
    const nepal = normaliseNepalMobile(raw)
    if (nepal) return nepal
    const compact = raw.replace(/[\s().-]/g, "").replace(/^00/, "+")
    return /^\+[1-9]\d{7,14}$/.test(compact) ? compact : null
}

/** Refuses a report whose call token names another call (someone pasting another call's interaction id). */
async function checkToken(call: JawafCallRow, token: string | null): Promise<void> {
    if (!token) return
    let claims: Awaited<ReturnType<typeof verifyCallToken>>
    try {
        // Checked as of the call's start: the token's 30 minutes have passed by the time the call is saved.
        claims = await verifyCallToken(token, call.startedAt.getTime())
    } catch {
        // VOICE_TOOL_SECRET not set here: nothing to check against (the setup could not have signed one either).
        return
    }
    if (!claims || claims.callId !== call.id || claims.botId !== call.botId || claims.workspaceId !== call.workspaceId) {
        throw new AppError("validation", "That call report belongs to another call.")
    }
}

export async function saveCall(call: JawafCallRow, r: CallReport): Promise<SavedCall> {
    await checkToken(call, r.callToken)
    const thisCall = and(eq(jawafCall.id, call.id), eq(jawafCall.workspaceId, call.workspaceId), eq(jawafCall.botId, call.botId))

    // 1. The interaction id, set once. Another call already holding it = a report for the wrong call.
    if (call.interactionId !== r.interactionId) {
        let claimed: { id: string }[] = []
        try {
            claimed = await db.update(jawafCall).set({ interactionId: r.interactionId, updatedAt: new Date() })
                .where(and(thisCall, or(isNull(jawafCall.interactionId), eq(jawafCall.interactionId, r.interactionId))))
                .returning({ id: jawafCall.id })
        } catch (err) {
            console.error("[jawaf] call interaction id not stored", err instanceof Error ? err.message : "unknown error")
        }
        if (!claimed.length) throw new AppError("conflict", "That call was already saved under another id.")
    }

    // 2. Times, length and Sarvam's cost.
    const startedAt = r.startedAt ?? call.startedAt
    const measured = r.seconds ?? (r.startedAt && r.endedAt ? (r.endedAt.getTime() - r.startedAt.getTime()) / 1000 : null)
    const seconds = measured !== null && Number.isFinite(measured) && measured >= 0 ? Math.round(measured) : null
    const endedAt = r.endedAt ?? (seconds !== null ? new Date(startedAt.getTime() + seconds * 1000) : new Date())
    const cost = sarvamCallCost(seconds)
    const phone = callerPhone(r.callerPhone)
    const now = new Date()

    await db.update(jawafCall).set({
        // A completed call never goes back to failed.
        status: sql`case when ${jawafCall.status} = 'completed' then 'completed' else ${r.status} end`,
        startedAt: r.startedAt ?? call.startedAt,
        endedAt: sql`coalesce(${jawafCall.endedAt}, ${endedAt.toISOString()}::timestamp)`,
        seconds: sql`coalesce(${seconds}::int, ${jawafCall.seconds})`,
        callerPhone: sql`coalesce(${jawafCall.callerPhone}, ${phone}::text)`,
        // Sarvam's record with a transcript wins over one without.
        raw: sql`case when ${jawafCall.raw} is null or ${r.turns.length > 0}::boolean then ${JSON.stringify(r.raw ?? null)}::jsonb else ${jawafCall.raw} end`,
        sarvamBilledSeconds: cost.billedSeconds,
        sarvamCostMicro: cost.costMicro,
        creditsMicro: sql`${cost.costMicro} + ${jawafCall.reviewCostMicro}`,
        updatedAt: now,
    }).where(thisCall)

    // 3. The conversation (channel `call`) and its messages, one per turn, spread over the call's length.
    const script = detectScript(r.turns.filter((t) => t.role === "caller").map((t) => t.text).join(" ")).script
    const span = (seconds ?? 0) * 1000
    const messageRows = (conversationId: string) => r.turns.map((t, i) => ({
        id: crypto.randomUUID(),
        workspaceId: call.workspaceId,
        botId: call.botId,
        conversationId,
        role: t.role === "caller" ? ("user" as const) : ("assistant" as const),
        text: t.text,
        script: t.role === "caller" ? detectScript(t.text).script : null,
        // Distinct, ordered times: the transcript reads back in the order it was said.
        createdAt: new Date(startedAt.getTime() + Math.floor((i * span) / Math.max(1, r.turns.length)) + i),
    }))

    let conversationId = call.conversationId
    let wroteTranscript = false
    if (!conversationId) {
        const id = crypto.randomUUID()
        const rows = messageRows(id)
        const insertConversation = db.insert(jawafConversation).values({
            id, workspaceId: call.workspaceId, botId: call.botId, channel: "call", visitorId: call.visitorId, userId: call.userId,
            script: r.turns.length ? script : null, messageCount: rows.length, startedAt, lastAt: endedAt,
        })
        const claim = db.update(jawafCall).set({ conversationId: id, updatedAt: now })
            .where(and(thisCall, isNull(jawafCall.conversationId))).returning({ id: jawafCall.id })
        let claimed: { id: string }[]
        if (rows.length) {
            const [, , c] = await db.batch([insertConversation, db.insert(jawafMessage).values(rows), claim])
            claimed = c
        } else {
            const [, c] = await db.batch([insertConversation, claim])
            claimed = c
        }
        if (claimed.length) {
            conversationId = id
            wroteTranscript = true
        } else {
            // Another report saved it a moment earlier: drop ours (its messages go with it) and use theirs.
            await db.delete(jawafConversation).where(and(eq(jawafConversation.id, id), eq(jawafConversation.workspaceId, call.workspaceId)))
            const [again] = await db.select({ conversationId: jawafCall.conversationId }).from(jawafCall).where(thisCall).limit(1)
            if (!again?.conversationId) throw new AppError("conflict", "The call could not be saved. Try again.")
            conversationId = again.conversationId
        }
    } else if (r.turns.length) {
        // Saved earlier with no transcript (Sarvam had not written it yet): write it now, once.
        const [had] = await db.select({ n: count() }).from(jawafMessage)
            .where(and(eq(jawafMessage.conversationId, conversationId), eq(jawafMessage.workspaceId, call.workspaceId)))
        if (Number(had?.n ?? 0) === 0) {
            const rows = messageRows(conversationId)
            await db.batch([
                db.insert(jawafMessage).values(rows),
                db.update(jawafConversation).set({ messageCount: rows.length, script, lastAt: endedAt })
                    .where(and(eq(jawafConversation.id, conversationId), eq(jawafConversation.workspaceId, call.workspaceId))),
                // The earlier review read nothing; it is due again.
                db.update(jawafCall).set({ reviewStatus: "pending", reviewError: null, updatedAt: now }).where(thisCall),
            ])
            wroteTranscript = true
        }
    }

    // 4. The caller as a contact, found again by phone (Sarvam's number only).
    if (phone && !call.contactId) await linkContact(call, conversationId, phone)

    // 5. Admin System > Costs: Sarvam's minutes, once per call (keyed by the interaction id). Never throws.
    if (cost.minutes > 0) {
        await recordVendorUsage({
            service: "sarvam_voice", operation: "call", units: cost.minutes, workspaceId: call.workspaceId, botId: call.botId,
            ref: `sarvam_voice:${r.interactionId}`,
        })
    }
    return { conversationId, wroteTranscript }
}

/** The bot's newest contact with this number, or a new one; linked to the call and its conversation. */
async function linkContact(call: JawafCallRow, conversationId: string, phone: string): Promise<void> {
    const [known] = await db.select({ id: jawafContact.id }).from(jawafContact)
        .where(and(eq(jawafContact.botId, call.botId), eq(jawafContact.workspaceId, call.workspaceId), sql`${jawafContact.fields}->>'phone' = ${phone}`))
        .orderBy(sql`${jawafContact.createdAt} desc`).limit(1)
    const contactId = known?.id ?? crypto.randomUUID()
    const link = db.update(jawafCall).set({ contactId, updatedAt: new Date() })
        .where(and(eq(jawafCall.id, call.id), eq(jawafCall.workspaceId, call.workspaceId), isNull(jawafCall.contactId)))
    const captured = db.update(jawafConversation).set({ contactCaptured: true })
        .where(and(eq(jawafConversation.id, conversationId), eq(jawafConversation.workspaceId, call.workspaceId)))
    if (known) {
        await db.batch([link, captured])
        return
    }
    await db.batch([
        db.insert(jawafContact).values({ id: contactId, workspaceId: call.workspaceId, botId: call.botId, conversationId, fields: { phone }, channel: "call" }),
        link,
        captured,
    ])
}
