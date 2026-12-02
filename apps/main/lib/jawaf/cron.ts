import "server-only"
import { defineCronJob, type CronJobResult } from "@repo/cron"
import { jobsRunner } from "@repo/jobs"
import { runDailyDigest, runHourlyEmails } from "@repo/jawaf/jobs"
import { queueWeeklyRereads, runDueJobs } from "./jobs"

/**
 * Jawaf's hourly cron job (production only - staging has no crons): queue the weekly re-reads that are due, run
 * slices of any job nobody is polling (a closed tab) for up to ~40 s, then the hourly emails (the 24 h setup reminder
 * and the unanswered batch; each has its own sent-marker). Registered in app/api/cron/[job]/route.ts.
 * In dev and staging the page's poll (`POST /api/jawaf/jobs/<id>/tick`) drives jobs instead; a manual run:
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3100/api/cron/jawaf-jobs
 */
export const jawafJobsCron = defineCronJob({
    name: "jawaf-jobs",
    slot: "hourly",
    description: "Queues weekly Jawaf website re-reads, advances Jawaf reading jobs nobody is watching and sends the hourly Jawaf emails.",
    async run({ now }): Promise<CronJobResult> {
        // JOBS_RUNNER=workflow: the boli-jobs Worker's own cron queues re-reads, resumes orphans and sends these emails.
        if (jobsRunner() === "workflow") return { skipped: "JOBS_RUNNER=workflow: boli-jobs runs these" }
        const queued = await queueWeeklyRereads(now)
        const { slices, finished } = await runDueJobs(40_000)
        const emails = await runHourlyEmails(now)
        return { rereadsQueued: queued, slices, finished, reminders: emails.reminders, unanswered: emails.unanswered }
    },
})

/**
 * The Jawaf daily summary email (JOBS_RUNNER=local; under workflow boli-jobs' `digest` Workflow sends it at 08:00
 * Nepal). Keyed per workspace per day, so a second run the same day mails nobody twice. Manual run:
 *   curl -X POST -H "Authorization: Bearer $CRON_SECRET" http://localhost:3100/api/cron/jawaf-digest
 */
export const jawafDigestCron = defineCronJob({
    name: "jawaf-digest",
    slot: "daily",
    description: "Sends each Jawaf owner the daily summary of their bots (conversations, unanswered, new contacts, follow-ups due).",
    async run({ now }): Promise<CronJobResult> {
        if (jobsRunner() === "workflow") return { skipped: "JOBS_RUNNER=workflow: boli-jobs runs the digest" }
        const { workspaces, sent } = await runDailyDigest(now)
        return { workspaces, sent }
    },
})
