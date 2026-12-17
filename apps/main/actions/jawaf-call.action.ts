"use server"

/**
 * Jawaf voice calls after hang-up (plan/main/jawaf/jawaf-voice.md tasks 6-8) - Server Actions. Only async exports.
 * Each checks its caller itself: the hang-up report the person who made the call (the session for a practice call,
 * the visitor cookie for a public / widget call); the Conversations ones the session and the workspace's Jawaf level,
 * then the bot through `loadBot` (workspace + bot), and lib/jawaf/voice/* filters by both again.
 */
import { cookies } from "next/headers"
import { and, db, eq } from "@repo/db"
import { jawafCall } from "@repo/db/schema"
import { requireSession } from "@repo/auth/next"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { loadBot } from "@/lib/jawaf/bots"
import { readVisitorId, VISITOR_COOKIE } from "@/lib/jawaf/public"
import { botCall, readCallDetail, setFollowUpDone } from "@/lib/jawaf/voice/call-detail"
import { fetchAfterHangUp, refreshBotCalls } from "@/lib/jawaf/voice/call-record"
import { rerunCallReview } from "@/lib/jawaf/voice/review"
import { getSession } from "@/lib/session"
import { requireWorkspaceAccess } from "@/lib/workspace"
import { jawafIdSchema } from "@/schemas/jawaf"
import {
    jawafCallRefSchema, reportJawafCallSchema, setJawafFollowUpSchema,
    type JawafCallRefInput, type ReportJawafCallInput, type SetJawafFollowUpInput,
} from "@/schemas/jawaf-call"
import type { JawafCallDetail, JawafCallFollowUp } from "@/types/jawaf-call"

const NOT_FOUND = "That call could not be found."

/**
 * The browser hung up: store Sarvam's ids on the call, then try to fetch Sarvam's record (3 tries, about 7 s, as
 * Relay). Returns the conversation the call was saved as, or null when Sarvam has not written it down yet - the
 * Conversations page fetches it later. The recording and boli-chat's review follow after the response.
 */
export async function reportJawafCall(input: ReportJawafCallInput): Promise<ActionResult<{ conversationId: string | null }>> {
    try {
        const parsed = reportJawafCallSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", NOT_FOUND)
        const { callId, interactionId, referenceId } = parsed.data
        const [call] = await db.select().from(jawafCall).where(eq(jawafCall.id, callId)).limit(1)
        if (!call) return failWith("notfound", NOT_FOUND)

        // Only the person who made the call may report it.
        if (call.userId) {
            const session = await getSession()
            if (!session || session.user.id !== call.userId) return failWith("notfound", NOT_FOUND)
        } else {
            const visitorId = readVisitorId((await cookies()).get(VISITOR_COOKIE)?.value)
            if (!visitorId || visitorId !== call.visitorId) return failWith("notfound", NOT_FOUND)
        }
        if (call.conversationId) return ok({ conversationId: call.conversationId })

        const thisCall = and(eq(jawafCall.id, call.id), eq(jawafCall.workspaceId, call.workspaceId))
        if (referenceId && !call.referenceId) {
            await db.update(jawafCall).set({ referenceId, updatedAt: new Date() }).where(thisCall)
        }
        if (!interactionId) {
            // Never reached Sarvam (cancelled at the microphone, or the line did not open): close it now, so it is not
            // left "in progress" until the 2-hour sweep. A call with a reference id may still be on Sarvam's side.
            if (!referenceId && !call.referenceId && call.status === "in_progress") {
                await db.update(jawafCall).set({ status: "failed", endedAt: new Date(), seconds: 0, updatedAt: new Date() })
                    .where(and(thisCall, eq(jawafCall.status, "in_progress")))
            }
            return ok({ conversationId: null })
        }
        if (call.interactionId && call.interactionId !== interactionId) return failWith("conflict", "That call was already reported with another id.")
        if (!call.interactionId) {
            const [other] = await db.select({ id: jawafCall.id }).from(jawafCall).where(eq(jawafCall.interactionId, interactionId)).limit(1)
            if (other && other.id !== call.id) return failWith("conflict", "That call was already reported with another id.")
            await db.update(jawafCall).set({ interactionId, updatedAt: new Date() }).where(thisCall)
        }
        return ok({ conversationId: await fetchAfterHangUp({ ...call, interactionId, referenceId: call.referenceId ?? referenceId }) })
    } catch (err) {
        return fail(err, "jawaf.call.report")
    }
}

/**
 * Conversations opened: fetch this bot's calls Sarvam had not written down in time, give up on calls never reported,
 * copy late recordings and restart lost reviews. Bounded (10 calls, one Sarvam request).
 */
export async function refreshPendingJawafCalls(botId: string): Promise<ActionResult<{ saved: number; reviewing: number }>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await refreshBotCalls(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.call.refresh")
    }
}

/** One call for the conversation sheet: recording link, review, follow-ups, suggestions, credits. */
export async function getJawafCall(input: JawafCallRefInput): Promise<ActionResult<JawafCallDetail>> {
    try {
        await requireSession()
        const parsed = jawafCallRefSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", NOT_FOUND)
        const ws = await requireWorkspaceAccess("jawaf", "view")
        const bot = await loadBot(ws.id, parsed.data.botId)
        return ok(await readCallDetail(bot, parsed.data.callId))
    } catch (err) {
        return fail(err, "jawaf.call.get")
    }
}

/** Mark one of a call's follow-ups done (or open again). */
export async function setJawafFollowUpDone(input: SetJawafFollowUpInput): Promise<ActionResult<JawafCallFollowUp>> {
    try {
        const session = await requireSession()
        const parsed = setJawafFollowUpSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That follow-up could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "answer")
        const bot = await loadBot(ws.id, parsed.data.botId)
        return ok(await setFollowUpDone(bot, parsed.data.id, parsed.data.done, session.user.id))
    } catch (err) {
        return fail(err, "jawaf.call.followUp")
    }
}

/** Run boli-chat's review of a call again (after it failed, or to read a late transcript). */
export async function rerunJawafCallReview(input: JawafCallRefInput): Promise<ActionResult<{ queued: true }>> {
    try {
        const session = await requireSession()
        const parsed = jawafCallRefSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", NOT_FOUND)
        const ws = await requireWorkspaceAccess("jawaf", "answer")
        const bot = await loadBot(ws.id, parsed.data.botId)
        const call = await botCall(bot, parsed.data.callId)
        if (!call.conversationId) return failWith("validation", "The call is not saved yet, so there is nothing to review.")
        if (call.reviewStatus === "running") return failWith("conflict", "The review is running now.")
        await rerunCallReview(call, session.user.id)
        return ok({ queued: true })
    } catch (err) {
        return fail(err, "jawaf.call.rerun")
    }
}
