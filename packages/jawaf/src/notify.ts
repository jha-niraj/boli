import { and, count, db, eq, gte, inArray, isNotNull, lt, sql } from "@repo/db"
import { jawafBot, jawafEmailLog, jawafFactSection, jawafPage, jawafSource, user, userSetting, workspaceMember } from "@repo/db/schema"
import {
    jawafFactSheetReadyEmail, jawafFirstVisitorEmail, jawafNewLeadEmail, jawafPagesFoundEmail, jawafReadFailedEmail, jawafSetupReminderEmail,
    jawafUnansweredEmail, sendEmailBatch, type EmailContent,
} from "@repo/email"
import { JAWAF_CHANNEL_LABELS, type JawafChannel } from "@repo/boli/jawaf"
import { normalizeAccess } from "@repo/boli/workspace-access"
import type { BotRow } from "./bots"

/**
 * Jawaf's notification emails (plan/repo/polish/jawaf-complete-round.md task F; next-fixes 14 + the chat-emails
 * decision). Framework-free: called from the job steps' end (rows.ts finishJob, both runners), from main's request
 * paths through `after()` (a new contact, a first visitor), from main's hourly / daily cron (JOBS_RUNNER=local) and from
 * boli-jobs' rereads / digest Workflows (JOBS_RUNNER=workflow).
 *
 *   setup     pages found (map done, setup only, once per bot) | fact sheet ready (first read with drafts, per job) |
 *             read failed (read / file job failed or read nothing, per job) | 24 h reminder (draft bot, once per bot)
 *   chat      new contact (per contact) | daily summary (per workspace per day) | first visitor (once per bot) |
 *             unanswered (3+ not-found replies in one clock hour, per bot per hour - so at most one an hour)
 *
 * ONCE per event: `deliver` inserts a `jawaf_email_log` row keyed by the event first (ON CONFLICT DO NOTHING) and sends
 * only when that insert won; the same key is Resend's Idempotency-Key. A failed send is recorded, never retried (a
 * late duplicate is worse than a missed nudge; the page shows the same facts). Nothing here throws: every entry point
 * catches and logs, so an email problem never fails a job, a cron run or a visitor's request.
 *
 * WHO: per person per bot (Jawaf > Settings > Notifications, user_setting `jawaf.notify.<botId>`). Candidates are the
 * workspace's owners and the members with Jawaf access; a person who never saved choices gets the defaults for their
 * role - owners on (everything but push), members off - so a member only gets mail after turning a switch on.
 */

// ---------------------------------------------------------------------------------------------------------------------
// Choices (shared with apps/main lib/jawaf/notify-prefs.ts, which re-exports these)
// ---------------------------------------------------------------------------------------------------------------------

export interface JawafNotifyPrefs {
    /** Email at once when a visitor leaves their details. */
    contactEmail: boolean
    /** More addresses that get the new-contact email. */
    extraEmails: string[]
    /** One summary email a day (08:00 Nepal time). */
    dailySummary: boolean
    /** The bell in the rail. */
    bell: boolean
    /** Browser push on this device. */
    push: boolean
    /** Setup progress: pages found, fact sheet ready, a read that failed, the one 24 h reminder. */
    setupEmails: boolean
    /** The bot's very first visitor. */
    firstVisitor: boolean
    /** 3 or more questions in an hour the bot could not answer (at most one email an hour). */
    unansweredAlert: boolean
}

export const notifyKey = (botId: string) => `jawaf.notify.${botId}`

/** What a person gets before they ever save: owners everything by email (no push), members nothing by email. */
export function defaultNotifyPrefs(owner: boolean): JawafNotifyPrefs {
    return { contactEmail: owner, extraEmails: [], dailySummary: owner, bell: true, push: false, setupEmails: owner, firstVisitor: owner, unansweredAlert: owner }
}

export function narrowNotifyPrefs(raw: unknown, owner: boolean): JawafNotifyPrefs {
    const d = defaultNotifyPrefs(owner)
    const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {}
    const bool = (v: unknown, def: boolean) => (typeof v === "boolean" ? v : def)
    return {
        contactEmail: bool(o.contactEmail, d.contactEmail),
        extraEmails: Array.isArray(o.extraEmails) ? o.extraEmails.filter((e): e is string => typeof e === "string").slice(0, 5) : [],
        dailySummary: bool(o.dailySummary, d.dailySummary),
        bell: bool(o.bell, d.bell),
        push: bool(o.push, d.push),
        setupEmails: bool(o.setupEmails, d.setupEmails),
        firstVisitor: bool(o.firstVisitor, d.firstVisitor),
        unansweredAlert: bool(o.unansweredAlert, d.unansweredAlert),
    }
}

/** A person's choices for one bot, with their role's defaults (Settings > Notifications reads this). */
export async function readNotifyPrefsFor(userId: string, bot: { id: string; workspaceId: string }): Promise<JawafNotifyPrefs> {
    const [stored, member] = await db.batch([
        db.select({ value: userSetting.value }).from(userSetting).where(and(eq(userSetting.userId, userId), eq(userSetting.key, notifyKey(bot.id)))).limit(1),
        db.select({ role: workspaceMember.role }).from(workspaceMember).where(and(eq(workspaceMember.userId, userId), eq(workspaceMember.workspaceId, bot.workspaceId))).limit(1),
    ])
    return narrowNotifyPrefs(stored[0]?.value, member[0]?.role === "owner")
}

// ---------------------------------------------------------------------------------------------------------------------
// Who, links, sending once
// ---------------------------------------------------------------------------------------------------------------------

export interface NotifyRecipient {
    userId: string
    email: string
    name: string | null
    prefs: JawafNotifyPrefs
}

/**
 * Per bot of one workspace: the owners + members with Jawaf access, each with their choices for that bot. Two reads in
 * one round trip, whatever the number of bots.
 */
export async function audience(workspaceId: string, botIds: string[]): Promise<Map<string, NotifyRecipient[]>> {
    const out = new Map<string, NotifyRecipient[]>(botIds.map((id) => [id, []]))
    if (!botIds.length) return out
    const [members, settings] = await db.batch([
        db.select({ userId: workspaceMember.userId, role: workspaceMember.role, access: workspaceMember.access, email: user.email, name: user.name })
            .from(workspaceMember).innerJoin(user, eq(user.id, workspaceMember.userId))
            .where(eq(workspaceMember.workspaceId, workspaceId)),
        db.select({ userId: userSetting.userId, key: userSetting.key, value: userSetting.value }).from(userSetting)
            .where(inArray(userSetting.key, botIds.map(notifyKey))),
    ])
    const stored = new Map(settings.map((s) => [`${s.userId}|${s.key}`, s.value]))
    for (const m of members) {
        const owner = m.role === "owner"
        if (!owner && !normalizeAccess(m.access).jawaf.access) continue
        if (!m.email) continue
        for (const botId of botIds) {
            out.get(botId)!.push({ userId: m.userId, email: m.email, name: m.name, prefs: narrowNotifyPrefs(stored.get(`${m.userId}|${notifyKey(botId)}`), owner) })
        }
    }
    return out
}

/** main's origin for links (the same key the email layout reads for its art). Null = cannot link, so nothing is sent. */
function appBase(): string | null {
    const raw = process.env.MAIN_APP_URL?.trim()
    return raw && /^https?:\/\//i.test(raw) ? raw.replace(/\/+$/, "") : null
}

/**
 * Main's pages, written here because this package cannot import apps/main's ROUTES (lib/navigation.ts) - keep in step.
 */
export const JAWAF_EMAIL_PATHS = {
    home: "/jawaf",
    setup: "/jawaf/setup",
    knowledge: "/jawaf/knowledge?tab=pages",
    facts: "/jawaf/knowledge?tab=facts",
    files: "/jawaf/knowledge?tab=files",
    conversations: "/jawaf/conversations",
    conversation: (id: string) => `/jawaf/conversations?c=${encodeURIComponent(id)}`,
    contact: (id: string) => `/jawaf/contacts?c=${encodeURIComponent(id)}`,
    share: "/jawaf/share",
    billing: "/billing",
} as const

/** A link that first switches to the bot's workspace and the bot (main's /api/jawaf/open), then opens `to`. */
function openLink(base: string, bot: { id: string; workspaceId: string }, to: string): string {
    const q = new URLSearchParams({ workspace: bot.workspaceId, bot: bot.id, to })
    return `${base}/api/jawaf/open?${q.toString()}`
}

type EmailKindKey = "pages_found" | "fact_sheet" | "read_failed" | "setup_reminder" | "lead" | "digest" | "first_visitor" | "unanswered"

export type DeliverResult = "sent" | "skipped" | "failed" | "duplicate"

/**
 * Send one event's mails once: the marker row first (the key), then ONE Resend batch request (one mail per person, so
 * nobody sees another's address), then the row's outcome. `mails` is built only when the marker is new.
 */
export async function deliver(ev: {
    key: string
    kind: EmailKindKey
    workspaceId: string | null
    botId: string | null
    mails: () => Promise<{ to: string; content: EmailContent }[]>
}): Promise<DeliverResult> {
    const [won] = await db.insert(jawafEmailLog).values({ key: ev.key, kind: ev.kind, workspaceId: ev.workspaceId, botId: ev.botId })
        .onConflictDoNothing().returning({ id: jawafEmailLog.id })
    if (!won) return "duplicate"
    const close = (status: "sent" | "skipped" | "failed", recipients: number, error: string | null = null) =>
        db.update(jawafEmailLog).set({ status, recipients, error, sentAt: status === "sent" ? new Date() : null }).where(eq(jawafEmailLog.id, won.id))
    try {
        const mails = await ev.mails()
        if (!mails.length) {
            await close("skipped", 0, "Nobody has this email switched on")
            return "skipped"
        }
        const r = await sendEmailBatch(mails.map((m) => ({ to: m.to, ...m.content })), { idempotencyKey: `jawaf/${ev.key}` })
        if (r.status === "sent") {
            await close("sent", mails.length)
            return "sent"
        }
        await close(r.status, mails.length, r.status === "skipped" ? r.reason : r.error)
        return r.status
    } catch (err) {
        const msg = err instanceof Error ? err.message : "Unknown error"
        console.error("[jawaf] email failed", ev.kind, msg)
        await close("failed", 0, msg.slice(0, 300)).catch(() => undefined)
        return "failed"
    }
}

/** Unique addresses, case-insensitive. */
function uniq(addresses: string[]): string[] {
    const seen = new Set<string>()
    return addresses.filter((a) => {
        const k = a.trim().toLowerCase()
        if (!k || seen.has(k)) return false
        seen.add(k)
        return true
    })
}

const channelWord = (c: string | null | undefined) => (c && c in JAWAF_CHANNEL_LABELS ? JAWAF_CHANNEL_LABELS[c as JawafChannel] : "Link")

/** Nepal-time words for a moment ("08:00 on 3 December, Nepal time"), the same on every server. */
export function nepalTime(d: Date, withDay = true): string {
    const time = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kathmandu" }).format(d)
    if (!withDay) return time
    const day = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", timeZone: "Asia/Kathmandu" }).format(d)
    return `${time} on ${day}, Nepal time`
}

async function safely<T>(what: string, fn: () => Promise<T>, fallback: T): Promise<T> {
    try {
        return await fn()
    } catch (err) {
        console.error(`[jawaf] ${what} email skipped`, err instanceof Error ? err.message : err)
        return fallback
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// Setup: called once a job ends (rows.ts finishJob / failIfActive, both runners)
// ---------------------------------------------------------------------------------------------------------------------

interface EndedJob {
    id: string
    kind: string
    status: string
    botId: string
    workspaceId: string
    sourceId: string | null
    error: string | null
    errorCode: string | null
    cursor: unknown
}

const cursorOf = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** The email a finished map / read / file job owes, if any. Never throws. */
export async function notifyJobEnded(job: EndedJob): Promise<void> {
    if (job.kind !== "map" && job.kind !== "read" && job.kind !== "file") return
    if (job.status !== "done" && job.status !== "failed") return
    await safely(`job ${job.kind}`, async () => {
        const base = appBase()
        if (!base) return console.warn("[jawaf] email skipped: MAIN_APP_URL is not set")
        const [bot] = await db.select().from(jawafBot).where(and(eq(jawafBot.id, job.botId), eq(jawafBot.workspaceId, job.workspaceId))).limit(1)
        if (!bot || bot.demo) return // demos are built by the Boli team; their workspace is ours
        const c = cursorOf(job.cursor)
        const to = async (pick: (p: JawafNotifyPrefs) => boolean) => ((await audience(bot.workspaceId, [bot.id])).get(bot.id) ?? []).filter((r) => pick(r.prefs))

        if (job.kind === "map") {
            if (job.status !== "done" || bot.status !== "draft" || !["business", "pages"].includes(bot.setupStep)) return
            await deliver({
                key: `pages_found:${bot.id}`, kind: "pages_found", workspaceId: bot.workspaceId, botId: bot.id,
                mails: async () => {
                    const [[all], [inc]] = await db.batch([
                        db.select({ n: count() }).from(jawafPage).where(and(eq(jawafPage.botId, bot.id), isNotNull(jawafPage.url))),
                        db.select({ n: count() }).from(jawafPage).where(and(eq(jawafPage.botId, bot.id), eq(jawafPage.status, "included"))),
                    ])
                    const found = Number(all?.n ?? 0)
                    if (!found) return []
                    const content = jawafPagesFoundEmail({ botName: bot.name, found, included: Number(inc?.n ?? 0), url: openLink(base, bot, JAWAF_EMAIL_PATHS.setup) })
                    return (await to((p) => p.setupEmails)).map((r) => ({ to: r.email, content }))
                },
            })
            return
        }

        // read / file
        const auto = c.auto === true
        const [[read], [failedPages]] = job.kind === "read"
            ? await db.batch([
                db.select({ n: count() }).from(jawafPage).where(and(eq(jawafPage.botId, bot.id), eq(jawafPage.status, "included"), eq(jawafPage.readStatus, "read"), isNotNull(jawafPage.url))),
                db.select({ n: count() }).from(jawafPage).where(and(eq(jawafPage.botId, bot.id), eq(jawafPage.status, "included"), eq(jawafPage.readStatus, "failed"), isNotNull(jawafPage.url))),
            ])
            : [[{ n: 0 }], [{ n: 0 }]]
        const pagesRead = Number(read?.n ?? 0)
        const pagesFailed = Number(failedPages?.n ?? 0)
        const readNothing = job.kind === "read" && job.status === "done" && pagesRead === 0 && pagesFailed > 0

        if (job.status === "failed" || readNothing) {
            let what = "your website"
            if (job.kind === "file" && job.sourceId) {
                const [src] = await db.select({ fileName: jawafSource.fileName }).from(jawafSource).where(and(eq(jawafSource.id, job.sourceId), eq(jawafSource.botId, bot.id))).limit(1)
                what = src?.fileName ?? "your file"
            }
            const credits = job.errorCode === "credits"
            const error = readNothing ? `None of the ${pagesFailed} pages could be read.` : job.error ?? "Reading stopped before it finished."
            await deliver({
                key: `read_failed:${job.id}`, kind: "read_failed", workspaceId: bot.workspaceId, botId: bot.id,
                mails: async () => {
                    const url = openLink(base, bot, credits ? JAWAF_EMAIL_PATHS.billing : job.kind === "file" ? JAWAF_EMAIL_PATHS.files : JAWAF_EMAIL_PATHS.knowledge)
                    const content = jawafReadFailedEmail({ botName: bot.name, what, error, outOfCredits: credits, url })
                    return (await to((p) => p.setupEmails)).map((r) => ({ to: r.email, content }))
                },
            })
            return
        }

        // A first read that drafted the fact sheet. Re-reads (auto or Re-read now) and files send nothing on success.
        if (job.kind !== "read" || auto || c.draft !== true) return
        const notes = Array.isArray(c.draftNotes) ? c.draftNotes.filter((n): n is string => typeof n === "string") : []
        const emptySections = notes.map((n) => n.split(":")[0]!.trim()).filter(Boolean)
        await deliver({
            key: `fact_sheet:${job.id}`, kind: "fact_sheet", workspaceId: bot.workspaceId, botId: bot.id,
            mails: async () => {
                const content = jawafFactSheetReadyEmail({ botName: bot.name, pagesRead, pagesFailed, emptySections, url: openLink(base, bot, JAWAF_EMAIL_PATHS.facts) })
                return (await to((p) => p.setupEmails)).map((r) => ({ to: r.email, content }))
            },
        })
    }, undefined)
}

// ---------------------------------------------------------------------------------------------------------------------
// Chat: a new contact and the first visitor (main's request paths, from after())
// ---------------------------------------------------------------------------------------------------------------------

/** A visitor left their details. `fields` are [label, value] with the bot's own labels (main builds them). */
export async function notifyNewLead(input: { bot: BotRow; contactId: string; fields: [string, string][]; channel: string; conversationId: string | null }): Promise<void> {
    const { bot } = input
    if (bot.demo) return
    await safely("new contact", async () => {
        const base = appBase()
        if (!base) return console.warn("[jawaf] email skipped: MAIN_APP_URL is not set")
        await deliver({
            key: `lead:${input.contactId}`, kind: "lead", workspaceId: bot.workspaceId, botId: bot.id,
            mails: async () => {
                const people = ((await audience(bot.workspaceId, [bot.id])).get(bot.id) ?? []).filter((r) => r.prefs.contactEmail)
                const addresses = uniq(people.flatMap((r) => [r.email, ...r.prefs.extraEmails]))
                if (!addresses.length) return []
                const question = input.conversationId ? await firstQuestion(input.conversationId) : null
                const name = input.fields.find(([label]) => /name/i.test(label))?.[1]?.trim()
                const content = jawafNewLeadEmail({
                    botName: bot.name, who: name || "A visitor", fields: input.fields, question, channel: channelWord(input.channel),
                    url: openLink(base, bot, JAWAF_EMAIL_PATHS.contact(input.contactId)),
                })
                return addresses.map((to) => ({ to, content }))
            },
        })
    }, undefined)
}

async function firstQuestion(conversationId: string): Promise<string | null> {
    const res = await db.execute(sql`SELECT left(text, 300) AS q FROM jawaf_message WHERE conversation_id = ${conversationId} AND role = 'user' ORDER BY created_at ASC LIMIT 1`)
    const q = (res.rows[0] as { q?: unknown } | undefined)?.q
    return typeof q === "string" ? q : null
}

/**
 * Called when a public conversation is created (not the playground). Cheap until it matters: one count, and only the
 * first public conversation goes on to the marker.
 */
export async function notifyFirstVisitor(input: { bot: BotRow; conversationId: string; channel: string; question: string }): Promise<void> {
    const { bot } = input
    if (bot.demo || input.channel === "playground") return
    await safely("first visitor", async () => {
        const res = await db.execute(sql`SELECT count(*)::int AS n FROM jawaf_conversation WHERE bot_id = ${bot.id} AND channel <> 'playground'`)
        if (((res.rows[0] as { n?: number } | undefined)?.n ?? 0) > 1) return
        const base = appBase()
        if (!base) return console.warn("[jawaf] email skipped: MAIN_APP_URL is not set")
        await deliver({
            key: `first_visitor:${bot.id}`, kind: "first_visitor", workspaceId: bot.workspaceId, botId: bot.id,
            mails: async () => {
                const content = jawafFirstVisitorEmail({ botName: bot.name, question: input.question, channel: channelWord(input.channel), url: openLink(base, bot, JAWAF_EMAIL_PATHS.conversation(input.conversationId)) })
                return ((await audience(bot.workspaceId, [bot.id])).get(bot.id) ?? []).filter((r) => r.prefs.firstVisitor).map((r) => ({ to: r.email, content }))
            },
        })
    }, undefined)
}

// ---------------------------------------------------------------------------------------------------------------------
// Hourly: the 24 h setup reminder and the unanswered batch (main's jawaf-jobs cron / boli-jobs' rereads Workflow)
// ---------------------------------------------------------------------------------------------------------------------

/** A reminder goes to draft bots started between 24 and 72 hours ago (a missed cron hour still catches them). */
const REMINDER_FROM_MS = 24 * 3_600_000
const REMINDER_TO_MS = 72 * 3_600_000
/** Not-found replies in one clock hour that make an alert. */
export const UNANSWERED_ALERT_MIN = 3
const UNANSWERED_LIST_MAX = 5

/** One reminder per draft bot a day after it was started, saying what is still missing. Returns how many sent. */
export async function sendSetupReminders(now: Date): Promise<number> {
    return safely("setup reminder", async () => {
        const base = appBase()
        if (!base) return 0
        const bots = await db.select().from(jawafBot).where(and(
            eq(jawafBot.status, "draft"), eq(jawafBot.demo, false),
            lt(jawafBot.createdAt, new Date(now.getTime() - REMINDER_FROM_MS)), gte(jawafBot.createdAt, new Date(now.getTime() - REMINDER_TO_MS)),
        )).limit(200)
        if (!bots.length) return 0
        const ids = bots.map((b) => b.id)
        const [done, read, about] = await db.batch([
            db.select({ key: jawafEmailLog.key }).from(jawafEmailLog).where(inArray(jawafEmailLog.key, ids.map((id) => `setup_reminder:${id}`))),
            db.select({ botId: jawafPage.botId, n: count() }).from(jawafPage).where(and(inArray(jawafPage.botId, ids), eq(jawafPage.status, "included"), eq(jawafPage.readStatus, "read"))).groupBy(jawafPage.botId),
            db.select({ botId: jawafFactSection.botId }).from(jawafFactSection).where(and(inArray(jawafFactSection.botId, ids), eq(jawafFactSection.key, "about"), eq(jawafFactSection.approved, true))),
        ])
        const sentAlready = new Set(done.map((d) => d.key))
        const hasRead = new Set(read.filter((r) => Number(r.n) > 0).map((r) => r.botId))
        const aboutOk = new Set(about.map((a) => a.botId))
        const due = bots.filter((b) => !sentAlready.has(`setup_reminder:${b.id}`))
        let sent = 0
        for (const [workspaceId, wsBots] of groupBy(due, (b) => b.workspaceId)) {
            const people = await audience(workspaceId, wsBots.map((b) => b.id))
            for (const bot of wsBots) {
                const missing = [
                    hasRead.has(bot.id) ? null : "Read at least one website page or file (Knowledge)",
                    aboutOk.has(bot.id) ? null : "Approve the About section of your fact sheet (Knowledge > Facts)",
                    "Press Go live on Share, then share the link or the QR poster",
                ].filter((m): m is string => !!m)
                const url = openLink(base, bot, !hasRead.has(bot.id) && ["business", "pages", "reading"].includes(bot.setupStep) ? JAWAF_EMAIL_PATHS.setup : JAWAF_EMAIL_PATHS.share)
                const r = await deliver({
                    key: `setup_reminder:${bot.id}`, kind: "setup_reminder", workspaceId, botId: bot.id,
                    mails: async () => {
                        const content = jawafSetupReminderEmail({ botName: bot.name, missing, url })
                        return (people.get(bot.id) ?? []).filter((p) => p.prefs.setupEmails).map((p) => ({ to: p.email, content }))
                    },
                })
                if (r === "sent") sent++
            }
        }
        return sent
    }, 0)
}

/**
 * The previous clock hour: every live bot with UNANSWERED_ALERT_MIN+ not-found replies to visitors (playground left
 * out) gets one email listing the questions. Keyed by bot + hour, so it is at most one an hour whoever runs it.
 */
export async function sendUnansweredAlerts(now: Date): Promise<number> {
    return safely("unanswered", async () => {
        const base = appBase()
        if (!base) return 0
        const end = new Date(Math.floor(now.getTime() / 3_600_000) * 3_600_000)
        const start = new Date(end.getTime() - 3_600_000)
        const res = await db.execute(sql`
            SELECT a.bot_id, b.workspace_id, b.name, count(*) OVER (PARTITION BY a.bot_id)::int AS n,
                   (SELECT left(u.text, 200) FROM jawaf_message u
                     WHERE u.conversation_id = a.conversation_id AND u.role = 'user' AND u.created_at <= a.created_at
                     ORDER BY u.created_at DESC LIMIT 1) AS question,
                   row_number() OVER (PARTITION BY a.bot_id ORDER BY a.created_at DESC)::int AS rn
              FROM jawaf_message a
              JOIN jawaf_conversation c ON c.id = a.conversation_id
              JOIN jawaf_bot b ON b.id = a.bot_id
             WHERE a.role = 'assistant' AND a.status = 'not_found' AND c.channel <> 'playground'
               AND b.status = 'live' AND b.demo = false
               AND a.created_at >= ${start.toISOString()}::timestamp AND a.created_at < ${end.toISOString()}::timestamp
        `)
        type Row = { bot_id: string; workspace_id: string; name: string; n: number; question: string | null; rn: number }
        const byBot = new Map<string, { workspaceId: string; name: string; n: number; questions: string[] }>()
        for (const r of res.rows as Row[]) {
            if (Number(r.n) < UNANSWERED_ALERT_MIN) continue
            const e = byBot.get(r.bot_id) ?? { workspaceId: r.workspace_id, name: r.name, n: Number(r.n), questions: [] }
            if (Number(r.rn) <= UNANSWERED_LIST_MAX && r.question) e.questions.push(r.question)
            byBot.set(r.bot_id, e)
        }
        if (!byBot.size) return 0
        const hour = `${nepalTime(start, false)} and ${nepalTime(end, false)} Nepal time`
        const hourKey = start.toISOString().slice(0, 13)
        let sent = 0
        for (const [workspaceId, bots] of groupBy([...byBot.entries()], ([, v]) => v.workspaceId)) {
            const people = await audience(workspaceId, bots.map(([id]) => id))
            for (const [botId, b] of bots) {
                const r = await deliver({
                    key: `unanswered:${botId}:${hourKey}`, kind: "unanswered", workspaceId, botId,
                    mails: async () => {
                        const content = jawafUnansweredEmail({ botName: b.name, count: b.n, questions: [...new Set(b.questions)], hourLabel: hour, url: openLink(base, { id: botId, workspaceId }, JAWAF_EMAIL_PATHS.conversations) })
                        return (people.get(botId) ?? []).filter((p) => p.prefs.unansweredAlert).map((p) => ({ to: p.email, content }))
                    },
                })
                if (r === "sent") sent++
            }
        }
        return sent
    }, 0)
}

/** The hourly email work, one call for both runners. */
export async function runHourlyEmails(now: Date): Promise<{ reminders: number; unanswered: number }> {
    const [reminders, unanswered] = await Promise.all([sendSetupReminders(now), sendUnansweredAlerts(now)])
    return { reminders, unanswered }
}

export function groupBy<T>(items: T[], key: (t: T) => string): Map<string, T[]> {
    const out = new Map<string, T[]>()
    for (const t of items) out.set(key(t), [...(out.get(key(t)) ?? []), t])
    return out
}

/** For the digest (./jobs/digest.ts): links and recipients without re-exporting internals. */
export const notifyInternals = { appBase, openLink }
