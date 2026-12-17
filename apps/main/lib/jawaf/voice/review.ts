import "server-only"
import { after } from "next/server"
import { and, db, eq } from "@repo/db"
import { jawafCall } from "@repo/db/schema"
import { enqueueJob, runSlice, type JobRow } from "@/lib/jawaf/jobs"
import { jobs } from "@/lib/jobs"

/**
 * Queueing boli-chat's review of a saved call (plan/main/jawaf/jawaf-voice.md task 7). The review itself is the
 * `call_review` job step (packages/jawaf/src/voice/review.ts), so it runs the same under both runners:
 * - JOBS_RUNNER=workflow: dispatch starts a Workflow (needs the call_review Workflow in apps/jobs - see the plan).
 * - JOBS_RUNNER=local: nobody polls a review, so one slice runs right after the response (`after()`). A review that
 *   does not finish there is picked up by the next Conversations refresh or main's hourly cron (`runDueJobs`).
 * One active review per call (the job's source id is the call id), so queueing twice is one review.
 */

/** A slice in after() must end inside the Worker's 30 seconds after the response. */
const AFTER_SLICE_MS = 20_000

export async function queueCallReview(call: { id: string; workspaceId: string; botId: string }, createdById: string | null = null): Promise<JobRow> {
    const job = await enqueueJob({
        workspaceId: call.workspaceId, botId: call.botId, kind: "call_review", sourceId: call.id, createdById, label: "Reviewing the call",
    })
    runLater(job.id)
    return job
}

/** Run one local slice of a job after the response; outside a request it is left to the refresh / cron. */
export function runLater(jobId: string): void {
    // Under JOBS_RUNNER=workflow the Workflow is the runner; a local slice would only fight it for the lease.
    if (jobs.runner() !== "local") return
    try {
        after(async () => {
            try {
                await runSlice(jobId, AFTER_SLICE_MS)
            } catch (err) {
                console.error("[jawaf] call review slice failed", err instanceof Error ? err.message : "unknown error")
            }
        })
    } catch {
        // No request scope: the job stays queued and is run later.
    }
}

/** "Run again" on a call: the review goes back to pending and is queued. */
export async function rerunCallReview(call: { id: string; workspaceId: string; botId: string }, userId: string): Promise<JobRow> {
    await db.update(jawafCall).set({ reviewStatus: "pending", reviewError: null, updatedAt: new Date() })
        .where(and(eq(jawafCall.id, call.id), eq(jawafCall.workspaceId, call.workspaceId), eq(jawafCall.botId, call.botId)))
    return queueCallReview(call, userId)
}
