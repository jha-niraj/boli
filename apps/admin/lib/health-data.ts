import "server-only"

import { and, count, db, desc, eq, gte, inArray, lt, or, sql } from "@repo/db"
import { adminAuditLog, jawafBot, jawafJob } from "@repo/db/schema"
import { jobs as jobsClient } from "./jobs"
import { bridgeConfigured, bridgeModelHealth, type BridgeModelStatus } from "./jawaf-bridge"
import { adminCan, type AdminPermissions } from "./permissions"

/**
 * System > Health (plan/admin/jawaf/admin-v1.md task 1). Server only. The database check is one timed round trip (a
 * query no cache can answer); the rest is one `db.batch`. Jawaf's background jobs and the scheduled jobs' Run now show
 * only to admins who hold `jawaf`. The model (boli-chat) is read through the engine (main's admin bridge, or boli-jobs
 * under JOBS_RUNNER=workflow): its cached health read, in parallel with the database check; `fresh` ("Check again")
 * skips that cache.
 */

const DAY = 24 * 60 * 60 * 1000
const STUCK_QUEUED_MS = 15 * 60 * 1000
const JOB_ROWS = 10

export interface HealthJob {
    id: string
    botName: string
    kind: string
    status: string
    error: string | null
    at: string
}

export type HealthModel =
    | ({ checked: true } & BridgeModelStatus)
    /** The engine could not be asked (bridge off, app down): `note` says why. */
    | { checked: false; note: string }

export interface HealthData {
    database: { ok: boolean; latencyMs: number | null }
    /** boli-chat, the model every Kura and Jawaf answer runs on. */
    model: HealthModel
    errors: { last7: number; allTime: number } | null
    /** null = this admin cannot read Jawaf. */
    jobs: { running: number; queued: number; stuck: number; failed24h: number; recent: HealthJob[] } | null
    /** Where long jobs run: "workflow" = boli-jobs (Run now works), "local" = main's cron. null = no `jawaf`. */
    runner: "workflow" | "local" | null
    checkedAt: string
}

async function readModel(fresh: boolean): Promise<HealthModel> {
    if (!bridgeConfigured()) return { checked: false, note: "JAWAF_ADMIN_SECRET is not set, so the admin cannot ask the app." }
    try {
        const h = await bridgeModelHealth(fresh)
        return { checked: true, ...h.model }
    } catch (err) {
        console.error("[health] model check failed:", err instanceof Error ? err.message : err)
        return { checked: false, note: "The app did not answer the model check." }
    }
}

export async function loadHealthData(admin: { role: string; permissions: AdminPermissions }, opts: { fresh?: boolean } = {}): Promise<HealthData> {
    const now = new Date()
    // Started first, awaited last: the model check runs beside the database reads.
    const modelPromise = readModel(opts.fresh === true)
    // A real round trip (next-fixes 25: "0 ms"): a query with a fresh value each time, so nothing between here and Neon
    // can answer it from a cache, timed with performance.now() around the awaited HTTP call. On Workers the clock moves
    // only on I/O, which this is, so the figure is the network + query time.
    const nonce = crypto.randomUUID()
    const started = performance.now()
    let ok = true
    try {
        await db.execute(sql`select ${nonce}::text as nonce, now() as at`)
    } catch (err) {
        console.error("[health] database check failed:", err)
        ok = false
    }
    const latencyMs = ok ? Math.round(performance.now() - started) : null
    const runner = adminCan(admin, "jawaf") ? jobsClient.runner() : null
    if (!ok) return { database: { ok, latencyMs }, model: await modelPromise, errors: null, jobs: null, runner, checkedAt: now.toISOString() }

    const since7 = new Date(now.getTime() - 7 * DAY)
    const since24h = new Date(now.getTime() - DAY)
    const stuck = or(
        and(eq(jawafJob.status, "running"), lt(jawafJob.leaseUntil, now)),
        and(eq(jawafJob.status, "queued"), lt(jawafJob.createdAt, new Date(now.getTime() - STUCK_QUEUED_MS))),
    )

    const [errors7, errorsAll] = await db.batch([
        db.select({ n: count() }).from(adminAuditLog).where(and(eq(adminAuditLog.action, "ERROR"), gte(adminAuditLog.createdAt, since7))),
        db.select({ n: count() }).from(adminAuditLog).where(eq(adminAuditLog.action, "ERROR")),
    ])

    let jobs: HealthData["jobs"] = null
    if (adminCan(admin, "jawaf")) {
        const [running, queued, stuckN, failed, recent] = await db.batch([
            db.select({ n: count() }).from(jawafJob).where(eq(jawafJob.status, "running")),
            db.select({ n: count() }).from(jawafJob).where(eq(jawafJob.status, "queued")),
            db.select({ n: count() }).from(jawafJob).where(and(inArray(jawafJob.status, ["queued", "running"]), stuck)),
            db.select({ n: count() }).from(jawafJob).where(and(eq(jawafJob.status, "failed"), gte(jawafJob.updatedAt, since24h))),
            // Stuck jobs first, then the latest failures.
            db.select({
                id: jawafJob.id, kind: jawafJob.kind, status: jawafJob.status, error: jawafJob.error, updatedAt: jawafJob.updatedAt,
                botName: jawafBot.name,
            }).from(jawafJob).innerJoin(jawafBot, eq(jawafBot.id, jawafJob.botId))
                .where(or(and(inArray(jawafJob.status, ["queued", "running"]), stuck), and(eq(jawafJob.status, "failed"), gte(jawafJob.updatedAt, since24h))))
                .orderBy(desc(jawafJob.updatedAt)).limit(JOB_ROWS),
        ])
        jobs = {
            running: Number(running[0]?.n ?? 0),
            queued: Number(queued[0]?.n ?? 0),
            stuck: Number(stuckN[0]?.n ?? 0),
            failed24h: Number(failed[0]?.n ?? 0),
            recent: recent.map((j) => ({ id: j.id, botName: j.botName, kind: j.kind, status: j.status, error: j.error, at: j.updatedAt.toISOString() })),
        }
    }

    return {
        database: { ok, latencyMs },
        model: await modelPromise,
        errors: { last7: Number(errors7[0]?.n ?? 0), allTime: Number(errorsAll[0]?.n ?? 0) },
        jobs,
        runner,
        checkedAt: now.toISOString(),
    }
}
