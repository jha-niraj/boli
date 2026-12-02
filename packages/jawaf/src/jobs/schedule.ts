import { and, db, eq, inArray, isNotNull, lt, sql } from "@repo/db"
import { jawafPage, jawafSource } from "@repo/db/schema"
import { JAWAF_LIMITS } from "@repo/boli/jawaf"
import { loadBot, type BotRow } from "../bots"
import { enqueueJob, type JobRow } from "./rows"
import { sitemapLastmods } from "./sitemap"

/**
 * Firecrawl `maxAge` for an automatic re-read: serve Firecrawl's cached copy when it is this fresh (ms, Firecrawl v2).
 * The decision asked for 14 days, but Firecrawl silently caps maxAge at 7 days (604800000 ms) and a cached copy still
 * costs 1 credit - so the saving is the pages we never scrape (sitemap lastmod below); this only makes a scrape fast.
 */
export const REREAD_MAX_AGE_MS = 7 * 86_400_000

/**
 * Starting work: the row writes that come before a job (pages back to pending, sources to "reading"), then the row.
 * Every function here returns the job row(s); the CALLER dispatches them (packages/jobs client), which is a no-op
 * locally and a Workflow instance under JOBS_RUNNER=workflow.
 */

/**
 * Start reading a bot's included pages. `reread`: every included page goes back to pending (Train now / Re-read now,
 * read fresh: maxAge 0); unchanged pages are then not re-indexed (their hash). `draft`: draft the fact sheet
 * afterwards (first read). The automatic re-read is `queueReread` (changed pages only).
 */
export async function startRead(bot: BotRow, opts: { reread?: boolean; draft?: boolean; createdById?: string | null } = {}): Promise<JobRow> {
    if (opts.reread) {
        await db.update(jawafPage).set({ readStatus: "pending", updatedAt: new Date() })
            .where(and(eq(jawafPage.botId, bot.id), eq(jawafPage.status, "included"), inArray(jawafPage.readStatus, ["read", "failed"]), sql`${jawafPage.url} IS NOT NULL`))
    }
    await db.update(jawafSource).set({ status: "reading", updatedAt: new Date() }).where(and(eq(jawafSource.botId, bot.id), inArray(jawafSource.kind, ["site", "url"])))
    return enqueueJob({ workspaceId: bot.workspaceId, botId: bot.id, kind: "read", createdById: opts.createdById, cursor: { draft: Boolean(opts.draft), ...(opts.reread ? { maxAgeMs: 0 } : {}) }, label: "Starting to read" })
}

/** The bots whose site source is due for its automatic re-read (at most `limit`). */
export async function dueRereads(now: Date, limit = 50): Promise<{ botId: string; workspaceId: string }[]> {
    return db.selectDistinct({ botId: jawafSource.botId, workspaceId: jawafSource.workspaceId }).from(jawafSource)
        .where(and(inArray(jawafSource.kind, ["site", "url"]), lt(jawafSource.nextReadAt, now))).limit(limit)
}

/**
 * Queue ONE bot's automatic re-read (every JAWAF_LIMITS.rereadDays; re-reads never charge). Moves next_read_at first,
 * so a retry or an overlapping run does not queue it twice (and enqueueJob returns the active job anyway).
 *
 * Changed pages only: the site's sitemap (a free fetch) gives each page's lastmod. A read page whose lastmod is not
 * newer than its last read is left alone (no scrape, no credit). A page with a newer lastmod is read fresh (maxAge 0);
 * a page the sitemap says nothing about is read with Firecrawl's cache allowed (REREAD_MAX_AGE_MS); failed pages are
 * tried again. An unchanged page that IS read is still not re-indexed (its content hash). null = bot gone or nothing
 * to read.
 */
export async function queueReread(d: { botId: string; workspaceId: string }, now: Date): Promise<JobRow | null> {
    const bot = await loadBot(d.workspaceId, d.botId).catch(() => null)
    if (!bot) return null
    await db.update(jawafSource).set({ nextReadAt: new Date(now.getTime() + JAWAF_LIMITS.rereadDays * 86_400_000) })
        .where(and(eq(jawafSource.botId, bot.id), inArray(jawafSource.kind, ["site", "url"])))
    const [sources, pages] = await Promise.all([
        db.select({ url: jawafSource.url }).from(jawafSource)
            .where(and(eq(jawafSource.botId, bot.id), inArray(jawafSource.kind, ["site", "url"]), isNotNull(jawafSource.url))),
        db.select({ id: jawafPage.id, urlKey: jawafPage.urlKey, readStatus: jawafPage.readStatus, lastReadAt: jawafPage.lastReadAt }).from(jawafPage)
            .where(and(eq(jawafPage.botId, bot.id), eq(jawafPage.status, "included"), inArray(jawafPage.readStatus, ["read", "failed"]), isNotNull(jawafPage.url))),
    ])
    if (!pages.length) return null
    const origins = [...new Set(sources.flatMap((s) => { try { return [new URL(s.url!).origin] } catch { return [] } }))].slice(0, 3)
    const lastmod = new Map<string, number>()
    for (const o of origins) for (const [k, v] of await sitemapLastmods(o)) lastmod.set(k, Math.max(v, lastmod.get(k) ?? 0))
    const due: string[] = []
    const fresh: string[] = []
    for (const p of pages) {
        if (p.readStatus === "failed" || !p.lastReadAt) {
            due.push(p.id)
            continue
        }
        const at = p.urlKey ? lastmod.get(p.urlKey) : undefined
        if (at === undefined) due.push(p.id)
        else if (at > p.lastReadAt.getTime()) {
            due.push(p.id)
            fresh.push(p.id)
        }
    }
    if (!due.length) return null
    for (let i = 0; i < due.length; i += 200) {
        await db.update(jawafPage).set({ readStatus: "pending", updatedAt: new Date() })
            .where(and(eq(jawafPage.botId, bot.id), inArray(jawafPage.id, due.slice(i, i + 200)), inArray(jawafPage.readStatus, ["read", "failed"])))
    }
    await db.update(jawafSource).set({ status: "reading", updatedAt: new Date() }).where(and(eq(jawafSource.botId, bot.id), inArray(jawafSource.kind, ["site", "url"])))
    return enqueueJob({
        workspaceId: bot.workspaceId, botId: bot.id, kind: "read",
        cursor: { draft: false, auto: true, maxAgeMs: REREAD_MAX_AGE_MS, freshIds: fresh },
        label: "Starting to read",
    })
}

/** Queue the automatic re-read for every bot whose site source is due. Returns the queued jobs (for dispatch). */
export async function queueWeeklyRereads(now: Date): Promise<JobRow[]> {
    const out: JobRow[] = []
    for (const d of await dueRereads(now)) {
        const job = await queueReread(d, now)
        if (job) out.push(job)
    }
    return out
}
