import "server-only"
import { after } from "next/server"
import { and, db, desc, eq, gte, inArray, isNotNull, isNull, lt, or } from "@repo/db"
import { jawafCall, jawafJob } from "@repo/db/schema"
import { getInteractions, getRecording, isSarvamAgentConfigured, sarvamAgentScope, type SarvamAgentScope, type SarvamInteraction } from "@repo/sarvamai"
import { isStorageConfigured, putObject } from "@repo/storage"
import { turnsFromInteraction } from "@repo/jawaf/voice/review-turns"
import type { BotRow } from "@/lib/jawaf/bots"
import { queueCallReview, runLater } from "./review"
import { saveCall, type CallReport, type JawafCallRow } from "./save-call"

/**
 * Sarvam's record of a browser call (plan/main/jawaf/jawaf-voice.md task 6). KEY FACT from Relay: a browser call never
 * fires a webhook (webhooks belong to phone deployments), so the call is fetched from the analytics API by its
 * interaction id - up to 3 tries in the first seconds after hang-up, then again when Conversations opens. Copied from
 * Relay's lib/voice/call-record.ts. Never log what comes back (the caller's number and words are personal data).
 */

const DAY_MS = 24 * 60 * 60_000
/** Sarvam writes a call down a few seconds after it ends; the hang-up report waits this long (about 7 s) and no longer. */
const TRIES_MS = [1500, 2500, 3000]
/** Calls fetched per Conversations open (one Sarvam request for all of them). */
const REFRESH_MAX = 10
/** A call never reported (the tab closed mid-call) is given up after this long: it cannot be fetched without its id. */
const UNREPORTED_GIVE_UP_MS = 2 * 60 * 60_000
/** A recording missing this long after the call is not asked for again. */
const RECORDING_WINDOW_MS = 2 * 60 * 60_000
/** A review stuck queued or running this long (a lost after(), a dead slice) is run again on refresh. */
const REVIEW_STUCK_MS = 2 * 60_000

const utc = (v: string | null | undefined) => {
    const d = v ? new Date(/Z|[+-]\d\d:\d\d$/.test(v) ? v : `${v}Z`) : null
    return d && !Number.isNaN(d.getTime()) ? d : undefined
}

/** The shared agent, or null (logged by NAME) when this server has no Sarvam agent set up. */
export function agentScopeOrNull(): SarvamAgentScope | null {
    if (!isSarvamAgentConfigured()) return null
    try {
        return sarvamAgentScope()
    } catch (err) {
        console.error("[jawaf] voice agent not set up:", err instanceof Error ? err.message : "unknown error")
        return null
    }
}

/** Listed before it is written down: no end, no length and no transcript yet - ask again later. */
function isReady(i: SarvamInteraction): boolean {
    return Boolean(i.end_datetime || i.duration_in_seconds || (i.original_transcript && i.original_transcript.length))
}

export function reportFromInteraction(i: SarvamInteraction): CallReport {
    const turns = turnsFromInteraction(i)
    const token = i.agent_variables?.call_token
    return {
        interactionId: i.interaction_id,
        status: i.failure_reason && !turns.length ? "failed" : "completed",
        callerPhone: i.user_contact ?? null,
        startedAt: utc(i.start_datetime),
        endedAt: utc(i.end_datetime),
        // Sarvam sends 0 when it has no length.
        seconds: i.duration_in_seconds || null,
        turns,
        callToken: typeof token === "string" ? token : null,
        raw: i,
    }
}

/** Save these calls from what Sarvam has (one request). Returns the ids saved, each with its conversation. */
async function fill(scope: SarvamAgentScope, calls: JawafCallRow[]): Promise<Map<string, string>> {
    const withId = calls.filter((c) => c.interactionId)
    const saved = new Map<string, string>()
    if (!withId.length) return saved
    const since = new Date(Math.min(...withId.map((c) => c.startedAt.getTime())) - DAY_MS)
    const found = await getInteractions(scope, withId.map((c) => c.interactionId as string), since)
    for (const i of found.filter(isReady)) {
        const call = withId.find((c) => c.interactionId === i.interaction_id)
        if (!call) continue
        try {
            const s = await saveCall(call, reportFromInteraction(i))
            saved.set(call.id, s.conversationId)
            afterSaved(call, s.wroteTranscript)
        } catch (err) {
            console.error("[jawaf] call not saved", err instanceof Error ? err.message : "unknown error")
        }
    }
    return saved
}

/** After a save, outside the response: the recording to R2 (best effort) and the review. */
function afterSaved(call: JawafCallRow, wroteTranscript: boolean): void {
    try {
        after(async () => {
            await copyRecording(call)
        })
    } catch {
        // No request scope: the next refresh copies it.
    }
    if (wroteTranscript || call.reviewStatus === "pending") {
        queueCallReview(call).catch((err: unknown) => console.error("[jawaf] call review not queued", err instanceof Error ? err.message : "unknown error"))
    }
}

/**
 * The hang-up report: Sarvam's record if it is quick enough (3 tries in about 7 s). Returns the conversation id, or
 * null when Sarvam has not written the call down yet (Conversations fetches it later).
 */
export async function fetchAfterHangUp(call: JawafCallRow): Promise<string | null> {
    if (call.conversationId) return call.conversationId
    const scope = agentScopeOrNull()
    if (!scope || !call.interactionId) return null
    for (const ms of TRIES_MS) {
        await new Promise((r) => { setTimeout(r, ms) })
        try {
            const saved = (await fill(scope, [call])).get(call.id)
            if (saved) return saved
        } catch (err) {
            console.error("[jawaf] call record not fetched", err instanceof Error ? err.message : "unknown error")
        }
    }
    return null
}

/** The recording, copied once to R2 under the workspace (`jawaf/<workspace>/calls/<call>.wav`). Never throws. */
export async function copyRecording(call: Pick<JawafCallRow, "id" | "workspaceId" | "botId" | "interactionId" | "recordingKey">): Promise<void> {
    if (call.recordingKey || !call.interactionId || !isStorageConfigured()) return
    const scope = agentScopeOrNull()
    if (!scope) return
    try {
        const rec = await getRecording(scope, call.interactionId)
        if (!rec) return
        const ext = rec.contentType.includes("mpeg") ? "mp3" : rec.contentType.includes("ogg") ? "ogg" : "wav"
        const { key } = await putObject(`jawaf/${call.workspaceId}/calls/${call.id}.${ext}`, rec.bytes, rec.contentType)
        await db.update(jawafCall).set({ recordingKey: key, updatedAt: new Date() })
            .where(and(eq(jawafCall.id, call.id), eq(jawafCall.workspaceId, call.workspaceId), isNull(jawafCall.recordingKey)))
    } catch (err) {
        console.error("[jawaf] call recording not copied", err instanceof Error ? err.message : "unknown error")
    }
}

/**
 * When Conversations opens: fetch the bot's calls Sarvam had not written down in time, copy late recordings, give up
 * on calls never reported, and restart reviews that were lost. Bounded (REFRESH_MAX calls, one Sarvam request).
 */
export async function refreshBotCalls(bot: BotRow): Promise<{ saved: number; reviewing: number }> {
    const now = Date.now()
    const ofBot = and(eq(jawafCall.botId, bot.id), eq(jawafCall.workspaceId, bot.workspaceId))
    const [pending, unreported, noRecording, stuck] = await Promise.all([
        db.select().from(jawafCall)
            .where(and(ofBot, isNotNull(jawafCall.interactionId), isNull(jawafCall.conversationId), gte(jawafCall.startedAt, new Date(now - 7 * DAY_MS))))
            .orderBy(desc(jawafCall.startedAt)).limit(REFRESH_MAX),
        db.select({ id: jawafCall.id }).from(jawafCall)
            .where(and(ofBot, eq(jawafCall.status, "in_progress"), isNull(jawafCall.interactionId), lt(jawafCall.startedAt, new Date(now - UNREPORTED_GIVE_UP_MS))))
            .limit(50),
        db.select().from(jawafCall)
            .where(and(ofBot, isNotNull(jawafCall.interactionId), isNotNull(jawafCall.conversationId), isNull(jawafCall.recordingKey), gte(jawafCall.startedAt, new Date(now - RECORDING_WINDOW_MS))))
            .orderBy(desc(jawafCall.startedAt)).limit(3),
        db.select().from(jawafCall)
            .where(and(ofBot, isNotNull(jawafCall.conversationId), inArray(jawafCall.reviewStatus, ["pending", "running"]), lt(jawafCall.updatedAt, new Date(now - REVIEW_STUCK_MS))))
            .orderBy(desc(jawafCall.startedAt)).limit(5),
    ])

    if (unreported.length) {
        await db.update(jawafCall).set({ status: "failed", reviewStatus: "failed", reviewError: "The call ended before it was reported, so there is nothing to review.", updatedAt: new Date() })
            .where(and(ofBot, eq(jawafCall.status, "in_progress"), isNull(jawafCall.interactionId), inArray(jawafCall.id, unreported.map((u) => u.id))))
    }

    let saved = 0
    const scope = pending.length ? agentScopeOrNull() : null
    if (scope) {
        try {
            saved = (await fill(scope, pending)).size
        } catch (err) {
            console.error("[jawaf] calls not refreshed", err instanceof Error ? err.message : "unknown error")
        }
    }

    if (noRecording.length) {
        try {
            after(async () => { for (const c of noRecording) await copyRecording(c) })
        } catch {
            // No request scope: the next refresh tries again.
        }
    }

    // A review whose job is still active is run again here (local); one with no active job is queued again.
    let reviewing = 0
    if (stuck.length) {
        const active = await db.select({ id: jawafJob.id, sourceId: jawafJob.sourceId }).from(jawafJob)
            .where(and(eq(jawafJob.botId, bot.id), eq(jawafJob.workspaceId, bot.workspaceId), eq(jawafJob.kind, "call_review"),
                inArray(jawafJob.status, ["queued", "running"]), or(...stuck.map((c) => eq(jawafJob.sourceId, c.id)))))
        for (const c of stuck) {
            const job = active.find((j) => j.sourceId === c.id)
            try {
                if (job) runLater(job.id)
                else await queueCallReview(c)
                reviewing++
            } catch (err) {
                console.error("[jawaf] call review not restarted", err instanceof Error ? err.message : "unknown error")
            }
        }
    }
    return { saved, reviewing }
}
