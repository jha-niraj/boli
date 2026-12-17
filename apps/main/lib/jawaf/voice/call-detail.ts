import "server-only"
import { and, asc, db, desc, eq, inArray } from "@repo/db"
import { jawafCall, jawafContact, jawafFollowUp, jawafJob, jawafMessage, jawafQa } from "@repo/db/schema"
import { AppError } from "@repo/errors"
import {
    JAWAF_CALL_REVIEW_STATUSES, JAWAF_CALL_SOURCES, JAWAF_CALL_STATUSES, JAWAF_FOLLOW_UP_STATUSES,
    type JawafCallReviewStatus, type JawafCallSource, type JawafCallStatus, type JawafFollowUpStatus,
} from "@repo/boli/jawaf"
import { getDownloadUrl, isStorageConfigured } from "@repo/storage"
import type { CallReviewCursor } from "@repo/jawaf/voice/review"
import type { BotRow } from "@/lib/jawaf/bots"
import type { JawafCallDetail, JawafCallFollowUp } from "@/types/jawaf-call"

/**
 * One call for its section in the conversation sheet (plan/main/jawaf/jawaf-voice.md task 8), and the small writes the
 * sheet makes. The caller loaded the bot through `loadBot(workspaceId, botId)`; every query filters by bot AND workspace.
 */

/** The signed recording link lives this long; the sheet's query is refetched well before. */
const RECORDING_LINK_SECONDS = 60 * 60

const oneOf = <T extends string>(list: readonly T[], v: unknown, d: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : d)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const ofBot = (bot: BotRow) => and(eq(jawafCall.botId, bot.id), eq(jawafCall.workspaceId, bot.workspaceId))

/** The conversation a call was saved as (for `?call=<id>`); null when it is not saved yet or not this bot's. */
export async function callConversationId(bot: BotRow, callId: string): Promise<string | null> {
    const [c] = await db.select({ conversationId: jawafCall.conversationId }).from(jawafCall).where(and(ofBot(bot), eq(jawafCall.id, callId))).limit(1)
    return c?.conversationId ?? null
}

/** The suggestions the newest finished review kept in its job cursor (their plain English questions). */
function cursorSuggestions(cursor: unknown): Map<string, string> {
    const list = (obj(cursor) as CallReviewCursor).suggestions
    return new Map((Array.isArray(list) ? list : []).flatMap((s) => (typeof s?.messageId === "string" && typeof s.question === "string" ? [[s.messageId, s.question] as const] : [])))
}

export async function readCallDetail(bot: BotRow, callId: string): Promise<JawafCallDetail> {
    const [row] = await db.select({ c: jawafCall, contactFields: jawafContact.fields }).from(jawafCall)
        .leftJoin(jawafContact, and(eq(jawafContact.id, jawafCall.contactId), eq(jawafContact.botId, bot.id)))
        .where(and(ofBot(bot), eq(jawafCall.id, callId))).limit(1)
    if (!row) throw new AppError("notfound", "That call could not be found. It may have been deleted.")
    const c = row.c

    const [followUps, jobs, messages, recordingUrl] = await Promise.all([
        db.select().from(jawafFollowUp)
            .where(and(eq(jawafFollowUp.callId, c.id), eq(jawafFollowUp.botId, bot.id), eq(jawafFollowUp.workspaceId, bot.workspaceId)))
            .orderBy(asc(jawafFollowUp.createdAt)).limit(20),
        db.select({ cursor: jawafJob.cursor }).from(jawafJob)
            .where(and(eq(jawafJob.botId, bot.id), eq(jawafJob.workspaceId, bot.workspaceId), eq(jawafJob.kind, "call_review"), eq(jawafJob.sourceId, c.id), eq(jawafJob.status, "done")))
            .orderBy(desc(jawafJob.createdAt)).limit(1),
        c.conversationId
            ? db.select({ id: jawafMessage.id, role: jawafMessage.role, text: jawafMessage.text, status: jawafMessage.status }).from(jawafMessage)
                .where(and(eq(jawafMessage.conversationId, c.conversationId), eq(jawafMessage.botId, bot.id), eq(jawafMessage.workspaceId, bot.workspaceId)))
                .orderBy(asc(jawafMessage.createdAt), asc(jawafMessage.id)).limit(300)
            : Promise.resolve([]),
        recordingLink(c.recordingKey),
    ])

    // The replies the review marked not found, each with the caller's words just before it.
    const plain = cursorSuggestions(jobs[0]?.cursor)
    const notFound = messages.flatMap((m, i) => {
        if (m.role !== "assistant" || m.status !== "not_found") return []
        const asked = [...messages.slice(0, i)].reverse().find((x) => x.role === "user")?.text ?? ""
        return asked ? [{ messageId: m.id, asked, question: plain.get(m.id) ?? asked }] : []
    })
    const added = notFound.length
        ? await db.select({ id: jawafQa.sourceMessageId }).from(jawafQa)
            .where(and(eq(jawafQa.botId, bot.id), eq(jawafQa.workspaceId, bot.workspaceId), inArray(jawafQa.sourceMessageId, notFound.map((s) => s.messageId))))
        : []

    const fields = obj(row.contactFields)
    const name = typeof fields.name === "string" && fields.name.trim() ? fields.name.trim().slice(0, 120) : null
    return {
        id: c.id,
        conversationId: c.conversationId,
        source: oneOf<JawafCallSource>(JAWAF_CALL_SOURCES, c.source, "practice"),
        status: oneOf<JawafCallStatus>(JAWAF_CALL_STATUSES, c.status, "in_progress"),
        startedAt: c.startedAt.toISOString(),
        endedAt: c.endedAt ? c.endedAt.toISOString() : null,
        seconds: c.seconds,
        callerName: name,
        callerPhone: c.callerPhone,
        contactId: c.contactId,
        recordingUrl,
        review: {
            status: oneOf<JawafCallReviewStatus>(JAWAF_CALL_REVIEW_STATUSES, c.reviewStatus, "pending"),
            summary: c.reviewSummary,
            error: c.reviewError,
            reviewedAt: c.reviewedAt ? c.reviewedAt.toISOString() : null,
        },
        followUps: followUps.map(toFollowUp),
        suggestions: notFound.map((s) => ({ ...s, added: added.some((a) => a.id === s.messageId) })),
        credits: {
            sarvamMinutes: Math.round((c.sarvamBilledSeconds ?? 0) / 60),
            sarvamCostMicro: c.sarvamCostMicro,
            reviewInputTokens: c.reviewInputTokens,
            reviewOutputTokens: c.reviewOutputTokens,
            reviewCostMicro: c.reviewCostMicro,
            creditsMicro: c.creditsMicro,
            charged: c.charged,
        },
    }
}

/** A short-lived signed GET for the recording (private bucket or not). Never stored; null when there is none. */
async function recordingLink(key: string | null): Promise<string | null> {
    if (!key || !isStorageConfigured()) return null
    try {
        return await getDownloadUrl(key, RECORDING_LINK_SECONDS)
    } catch (err) {
        console.error("[jawaf] call recording link failed", err instanceof Error ? err.message : "unknown error")
        return null
    }
}

function toFollowUp(f: typeof jawafFollowUp.$inferSelect): JawafCallFollowUp {
    return {
        id: f.id,
        text: f.text,
        status: oneOf<JawafFollowUpStatus>(JAWAF_FOLLOW_UP_STATUSES, f.status, "open"),
        doneAt: f.doneAt ? f.doneAt.toISOString() : null,
    }
}

/** Mark a follow-up done (or open again). Throws notfound when it is not this bot's. */
export async function setFollowUpDone(bot: BotRow, id: string, done: boolean, userId: string): Promise<JawafCallFollowUp> {
    const now = new Date()
    const [f] = await db.update(jawafFollowUp)
        .set({ status: done ? "done" : "open", doneAt: done ? now : null, doneById: done ? userId : null, updatedAt: now })
        .where(and(eq(jawafFollowUp.id, id), eq(jawafFollowUp.botId, bot.id), eq(jawafFollowUp.workspaceId, bot.workspaceId)))
        .returning()
    if (!f) throw new AppError("notfound", "That follow-up could not be found. It may have been deleted.")
    return toFollowUp(f)
}

/** The call row for the sheet's writes (Run again), tenant-checked. */
export async function botCall(bot: BotRow, callId: string): Promise<typeof jawafCall.$inferSelect> {
    const [c] = await db.select().from(jawafCall).where(and(ofBot(bot), eq(jawafCall.id, callId))).limit(1)
    if (!c) throw new AppError("notfound", "That call could not be found. It may have been deleted.")
    return c
}
