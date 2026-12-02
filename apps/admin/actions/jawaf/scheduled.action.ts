"use server"

/**
 * System > Health "Run now" for the scheduled Jawaf jobs (next-fixes 24): staging has no crons (AGENTS.md section 4), so
 * the 2-weekly re-read sweep and the daily digest never ran anywhere deployed. This starts the SAME Workflow the
 * production cron starts (JawafRereadsWorkflow / JawafDigestWorkflow in boli-jobs, through the JOBS binding). The sweep
 * is idempotent (it moves next_read_at before queueing; only due bots are touched); the digest sends nothing yet.
 * Checks `jawaf` write; audited.
 */
import { failWith, fail, ok, type ActionResult } from "@repo/errors"
import type { ScheduledJobName } from "@repo/jobs"
import { requireAdminAction } from "../guard"
import { jobs } from "@/lib/jobs"
import { auditJawaf } from "@/lib/jawaf"

const LABEL: Record<ScheduledJobName, string> = { rereads: "the re-read sweep", digest: "the daily digest" }

export async function runScheduledJawafJob(name: ScheduledJobName): Promise<ActionResult<{ instanceId: string }>> {
    try {
        const admin = await requireAdminAction("jawaf", "write")
        if (name !== "rereads" && name !== "digest") return failWith("validation", "Pick the re-read sweep or the daily digest.")
        if (jobs.runner() !== "workflow") {
            return failWith("conflict", "Run now needs JOBS_RUNNER=workflow (the boli-jobs Worker). Locally, main's hourly cron jawaf-jobs runs the re-reads.")
        }
        const r = await (await jobs.rpc()).runScheduled(name)
        await auditJawaf(admin.id, {
            action: "CREATE", resourceType: "JawafScheduledJob", resourceId: r.instanceId, description: `Ran ${LABEL[name]} now`, metadata: { name },
        })
        return ok(r)
    } catch (err) {
        return fail(err, "jawaf.scheduled.run")
    }
}
