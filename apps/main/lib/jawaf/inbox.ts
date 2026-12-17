import "server-only"
import { and, asc, db, desc, eq, gte, sql } from "@repo/db"
import { jawafCall, jawafContact, jawafConversation, jawafMessage, user, workspaceMember } from "@repo/db/schema"
import { AppError } from "@repo/errors"
import {
    JAWAF_BUILTIN_FIELDS, JAWAF_CALL_REVIEW_STATUSES, JAWAF_CALL_SOURCES, JAWAF_CALL_STATUSES, JAWAF_CHANNEL_LABELS, JAWAF_CHANNELS, JAWAF_CONTACT_STATUS_LABELS, JAWAF_CONTACT_STATUSES, JAWAF_INTENTS, JAWAF_ORIGIN_KINDS,
    JAWAF_SCRIPTS, type JawafCallReviewStatus, type JawafCallSource, type JawafCallStatus, type JawafChannel, type JawafContactStatus, type JawafIntent,
    type JawafScript,
} from "@repo/boli/jawaf"
import { canUseProduct } from "@repo/boli/workspace-access"
import { toCsv, csvFilename, type CsvColumn } from "@repo/core/csv"
import type { JawafAnswerSource } from "@repo/jawaf/types"
import type {
    JawafContactRow, JawafContactsData, JawafConversationsData, JawafCsvFile, JawafInboxTotals, JawafLabelledField, JawafMemberOption, JawafTranscript,
} from "@/types/jawaf-inbox"
import { narrowContactFields, type BotRow } from "./bots"

/**
 * Jawaf > Conversations and Contacts for ONE bot (plan/repo/polish/jawaf-complete-round.md task B). The caller loaded
 * the bot through `loadBot(workspaceId, botId)` (workspace checked); every query here filters by the bot AND its
 * workspace again. Reads only - the writes are the small functions at the end, called from the actions.
 */

export const CONVERSATIONS_WINDOW_DAYS = 30
const CONVERSATIONS_CAP = 1000
const CONTACTS_CAP = 2000
const CSV_CAP = 20_000
const TIME_ZONE = "Asia/Kathmandu"

const num = (v: unknown): number => {
    const n = typeof v === "number" ? v : Number(v)
    return Number.isFinite(n) ? n : 0
}
const oneOf = <T extends string>(list: readonly T[], v: unknown, d: T): T => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : d)
const oneOfOrNull = <T extends string>(list: readonly T[], v: unknown): T | null => (typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : null)
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {})

/** An instant as its Nepal day, `YYYY-MM-DD`. */
export function nepalDay(d: Date): string {
    return d.toLocaleDateString("en-CA", { timeZone: TIME_ZONE })
}

/** A Nepal day (`YYYY-MM-DD`) as the instant it starts. */
export function nepalDayStartInstant(day: string): Date {
    return new Date(`${day}T00:00:00+05:45`)
}

// ---------------------------------------------------------------------------------------------------------------------
// Contact fields with the bot's labels
// ---------------------------------------------------------------------------------------------------------------------

const BUILTIN_LABELS: Record<string, string> = { name: "Name", phone: "Phone", email: "Email", interest: "Interested in", preferredTime: "Best time to call" }

/** The bot's field order and labels: the built-in fields first, then its custom fields. */
function fieldLabels(bot: BotRow): { key: string; label: string }[] {
    const custom = narrowContactFields(bot.contactFields).custom
    return [
        ...JAWAF_BUILTIN_FIELDS.map((key) => ({ key, label: BUILTIN_LABELS[key] ?? key })),
        // Stored without the public form's c_ prefix (lib/jawaf/public.ts).
        ...custom.map((f) => ({ key: f.id.startsWith("c_") ? f.id.slice(2) : f.id, label: f.label })),
    ]
}

function labelFields(raw: unknown, labels: { key: string; label: string }[]): JawafLabelledField[] {
    const f = obj(raw)
    const known = labels.flatMap(({ key, label }) => {
        const v = f[key]
        return typeof v === "string" && v.trim() ? [{ key, label, value: v.trim().slice(0, 500) }] : []
    })
    const seen = new Set(labels.map((l) => l.key))
    const rest = Object.entries(f).flatMap(([key, v]) => (!seen.has(key) && typeof v === "string" && v.trim() ? [{ key, label: key, value: v.trim().slice(0, 500) }] : []))
    return [...known, ...rest]
}

function narrowSources(raw: unknown): JawafAnswerSource[] {
    return (Array.isArray(raw) ? raw : []).flatMap((s) => {
        const x = obj(s)
        if (typeof x.n !== "number") return []
        return [{
            n: x.n,
            kind: oneOf(JAWAF_ORIGIN_KINDS, x.kind, "page"),
            title: typeof x.title === "string" ? x.title.slice(0, 200) : "Source",
            url: typeof x.url === "string" && /^https?:/i.test(x.url) ? x.url : null,
            fileName: typeof x.fileName === "string" ? x.fileName : null,
            snippet: typeof x.snippet === "string" ? x.snippet.slice(0, 300) : "",
        }]
    })
}

// ---------------------------------------------------------------------------------------------------------------------
// Conversations
// ---------------------------------------------------------------------------------------------------------------------

/**
 * The bot's conversations whose last message falls in the last 30 days, newest first, with per-conversation counts
 * from ONE grouped scan of their messages, plus the window's totals per channel (the page sums the channels it shows,
 * so the band stays exact when the list is capped). Two queries in parallel.
 */
export async function listBotConversations(bot: BotRow): Promise<JawafConversationsData> {
    const since = new Date(Date.now() - CONVERSATIONS_WINDOW_DAYS * 86_400_000)
    const inWindow = and(eq(jawafConversation.botId, bot.id), eq(jawafConversation.workspaceId, bot.workspaceId), gte(jawafConversation.lastAt, since))

    const msg = db.select({
        conversationId: jawafMessage.conversationId,
        questions: sql<number>`count(*) filter (where ${jawafMessage.role} = 'user')`.as("questions"),
        notFound: sql<number>`count(*) filter (where ${jawafMessage.role} = 'assistant' and ${jawafMessage.answered} = false)`.as("not_found"),
        thumbsDown: sql<number>`count(*) filter (where ${jawafMessage.rating} = -1)`.as("thumbs_down"),
        thumbsUp: sql<number>`count(*) filter (where ${jawafMessage.rating} = 1)`.as("thumbs_up"),
        firstQuestion: sql<string | null>`(array_agg(left(${jawafMessage.text}, 160) order by ${jawafMessage.createdAt}) filter (where ${jawafMessage.role} = 'user'))[1]`.as("first_question"),
    }).from(jawafMessage)
        .innerJoin(jawafConversation, eq(jawafConversation.id, jawafMessage.conversationId))
        .where(and(eq(jawafMessage.botId, bot.id), inWindow))
        .groupBy(jawafMessage.conversationId).as("m")

    const [rows, totRows, [callTot]] = await Promise.all([
        db.select({
            c: jawafConversation,
            questions: msg.questions, notFound: msg.notFound, thumbsDown: msg.thumbsDown, thumbsUp: msg.thumbsUp, firstQuestion: msg.firstQuestion,
            visitorName: sql<string | null>`(select left(k.fields->>'name', 120) from jawaf_contact k where k.conversation_id = ${jawafConversation.id} and k.bot_id = ${bot.id} order by k.created_at desc limit 1)`,
            // A voice call's own row (plan/main/jawaf/jawaf-voice.md task 8); its caller's name from the linked contact.
            call: {
                id: jawafCall.id, source: jawafCall.source, status: jawafCall.status, seconds: jawafCall.seconds,
                callerPhone: jawafCall.callerPhone, reviewStatus: jawafCall.reviewStatus,
            },
            callerName: sql<string | null>`(select left(k.fields->>'name', 120) from jawaf_contact k where k.id = ${jawafCall.contactId} and k.bot_id = ${bot.id})`,
        }).from(jawafConversation)
            .leftJoin(msg, eq(msg.conversationId, jawafConversation.id))
            .leftJoin(jawafCall, and(eq(jawafCall.conversationId, jawafConversation.id), eq(jawafCall.botId, bot.id), eq(jawafCall.workspaceId, bot.workspaceId)))
            .where(inWindow)
            .orderBy(desc(jawafConversation.lastAt)).limit(CONVERSATIONS_CAP + 1),
        db.select({
            channel: jawafConversation.channel,
            conversations: sql<number>`count(distinct ${jawafConversation.id})`,
            replies: sql<number>`count(${jawafMessage.id}) filter (where ${jawafMessage.role} = 'assistant' and ${jawafMessage.answered} is not null)`,
            answered: sql<number>`count(${jawafMessage.id}) filter (where ${jawafMessage.role} = 'assistant' and ${jawafMessage.answered} = true)`,
            notFound: sql<number>`count(${jawafMessage.id}) filter (where ${jawafMessage.role} = 'assistant' and ${jawafMessage.answered} = false)`,
            thumbsDown: sql<number>`count(${jawafMessage.id}) filter (where ${jawafMessage.rating} = -1)`,
            contacts: sql<number>`count(distinct ${jawafConversation.id}) filter (where ${jawafConversation.contactCaptured})`,
        }).from(jawafConversation)
            .leftJoin(jawafMessage, and(eq(jawafMessage.conversationId, jawafConversation.id), eq(jawafMessage.botId, bot.id)))
            .where(inWindow)
            .groupBy(jawafConversation.channel),
        // Calls STARTED in the window, saved or not (a call still being fetched from Sarvam counts).
        db.select({ calls: sql<number>`count(*)`, seconds: sql<number>`coalesce(sum(${jawafCall.seconds}), 0)` }).from(jawafCall)
            .where(and(eq(jawafCall.botId, bot.id), eq(jawafCall.workspaceId, bot.workspaceId), gte(jawafCall.startedAt, since))),
    ])

    const totals: JawafInboxTotals[] = totRows.flatMap((t) => {
        const channel = oneOfOrNull(JAWAF_CHANNELS, t.channel)
        return channel ? [{
            channel, conversations: num(t.conversations), replies: num(t.replies), answered: num(t.answered),
            notFound: num(t.notFound), thumbsDown: num(t.thumbsDown), contacts: num(t.contacts),
        }] : []
    })
    return {
        windowDays: CONVERSATIONS_WINDOW_DAYS,
        capped: rows.length > CONVERSATIONS_CAP,
        rows: rows.slice(0, CONVERSATIONS_CAP).map((r) => ({
            id: r.c.id,
            channel: oneOf<JawafChannel>(JAWAF_CHANNELS, r.c.channel, "link"),
            script: oneOfOrNull<JawafScript>(JAWAF_SCRIPTS, r.c.script),
            firstQuestion: r.firstQuestion ?? null,
            visitorName: r.visitorName?.trim() || null,
            questions: num(r.questions),
            notFound: num(r.notFound),
            thumbsUp: num(r.thumbsUp),
            thumbsDown: num(r.thumbsDown),
            contactCaptured: r.c.contactCaptured,
            handledAt: r.c.handledAt ? r.c.handledAt.toISOString() : null,
            startedAt: r.c.startedAt.toISOString(),
            lastAt: r.c.lastAt.toISOString(),
            call: r.call ? {
                id: r.call.id,
                source: oneOf<JawafCallSource>(JAWAF_CALL_SOURCES, r.call.source, "practice"),
                status: oneOf<JawafCallStatus>(JAWAF_CALL_STATUSES, r.call.status, "completed"),
                seconds: r.call.seconds,
                callerName: r.callerName?.trim() || null,
                callerPhone: r.call.callerPhone,
                reviewStatus: oneOf<JawafCallReviewStatus>(JAWAF_CALL_REVIEW_STATUSES, r.call.reviewStatus, "pending"),
            } : null,
        })),
        totals,
        calls: { calls: num(callTot?.calls), seconds: num(callTot?.seconds) },
    }
}

/** One conversation of this bot in full: messages (sources, script, status, time, ratings) and the contacts left. */
export async function botConversationTranscript(bot: BotRow, id: string): Promise<JawafTranscript> {
    const [[row], messages, contacts] = await Promise.all([
        db.select({ c: jawafConversation, handledByName: user.name }).from(jawafConversation)
            .leftJoin(user, eq(user.id, jawafConversation.handledById))
            .where(and(eq(jawafConversation.id, id), eq(jawafConversation.botId, bot.id), eq(jawafConversation.workspaceId, bot.workspaceId))).limit(1),
        db.select().from(jawafMessage)
            .where(and(eq(jawafMessage.conversationId, id), eq(jawafMessage.botId, bot.id), eq(jawafMessage.workspaceId, bot.workspaceId)))
            .orderBy(asc(jawafMessage.createdAt)).limit(300),
        db.select().from(jawafContact)
            .where(and(eq(jawafContact.conversationId, id), eq(jawafContact.botId, bot.id), eq(jawafContact.workspaceId, bot.workspaceId)))
            .orderBy(asc(jawafContact.createdAt)),
    ])
    if (!row) throw new AppError("notfound", "That conversation could not be found. It may have been deleted.")
    const labels = fieldLabels(bot)
    const { c } = row
    return {
        id: c.id,
        channel: oneOf<JawafChannel>(JAWAF_CHANNELS, c.channel, "link"),
        pageUrl: c.pageUrl && /^https?:/i.test(c.pageUrl) ? c.pageUrl : null,
        script: oneOfOrNull<JawafScript>(JAWAF_SCRIPTS, c.script),
        startedAt: c.startedAt.toISOString(),
        lastAt: c.lastAt.toISOString(),
        handledAt: c.handledAt ? c.handledAt.toISOString() : null,
        handledByName: row.handledByName ?? null,
        messages: messages.map((m) => ({
            id: m.id, role: m.role, text: m.text, status: m.status, script: m.script, rating: m.rating, ratingReason: m.ratingReason,
            latencyMs: m.latencyMs, sources: narrowSources(m.sources), createdAt: m.createdAt.toISOString(),
        })),
        contacts: contacts.map((k) => ({
            id: k.id,
            fields: labelFields(k.fields, labels),
            status: oneOf<JawafContactStatus>(JAWAF_CONTACT_STATUSES, k.status, "new"),
            createdAt: k.createdAt.toISOString(),
        })),
    }
}

/** Mark a conversation handled (or not). Throws notfound when it is not this bot's. */
export async function setConversationHandled(bot: BotRow, id: string, handled: boolean, userId: string): Promise<{ handledAt: string | null }> {
    const at = handled ? new Date() : null
    const res = await db.update(jawafConversation)
        .set({ handledAt: at, handledById: handled ? userId : null })
        .where(and(eq(jawafConversation.id, id), eq(jawafConversation.botId, bot.id), eq(jawafConversation.workspaceId, bot.workspaceId)))
        .returning({ id: jawafConversation.id })
    if (!res.length) throw new AppError("notfound", "That conversation could not be found. It may have been deleted.")
    return { handledAt: at ? at.toISOString() : null }
}

// ---------------------------------------------------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------------------------------------------------

/** Workspace members who can use Jawaf (owners always), for "Assign to". */
export async function jawafMembers(workspaceId: string): Promise<JawafMemberOption[]> {
    const rows = await db.select({ id: user.id, name: user.name, email: user.email, role: workspaceMember.role, access: workspaceMember.access })
        .from(workspaceMember).innerJoin(user, eq(user.id, workspaceMember.userId))
        .where(eq(workspaceMember.workspaceId, workspaceId))
        .orderBy(asc(user.name))
    return rows.filter((m) => canUseProduct(m, "jawaf")).map((m) => ({ id: m.id, name: m.name || m.email, email: m.email }))
}

type ContactDbRow = typeof jawafContact.$inferSelect

function toContactRow(k: ContactDbRow, assignedToName: string | null, labels: { key: string; label: string }[]): JawafContactRow {
    const fields = labelFields(k.fields, labels)
    const pick = (key: string) => fields.find((f) => f.key === key)?.value ?? null
    return {
        id: k.id,
        conversationId: k.conversationId,
        fields,
        name: pick("name"),
        phone: pick("phone"),
        email: pick("email"),
        status: oneOf<JawafContactStatus>(JAWAF_CONTACT_STATUSES, k.status, "new"),
        notes: k.notes,
        followUpDay: k.followUpAt ? nepalDay(k.followUpAt) : null,
        assignedToId: k.assignedToId,
        assignedToName,
        summary: k.summary,
        intent: oneOfOrNull<JawafIntent>(JAWAF_INTENTS, k.intent),
        channel: oneOf<JawafChannel>(JAWAF_CHANNELS, k.channel, "link"),
        createdAt: k.createdAt.toISOString(),
        updatedAt: k.updatedAt.toISOString(),
    }
}

function contactsQuery(bot: BotRow, cap: number) {
    return db.select({ k: jawafContact, assignedToName: user.name }).from(jawafContact)
        .leftJoin(user, eq(user.id, jawafContact.assignedToId))
        .where(and(eq(jawafContact.botId, bot.id), eq(jawafContact.workspaceId, bot.workspaceId)))
        .orderBy(desc(jawafContact.createdAt)).limit(cap)
}

/** Every contact the bot collected (newest first, capped) and the members who can be assigned. */
export async function listBotContacts(bot: BotRow): Promise<JawafContactsData> {
    const [rows, members] = await Promise.all([contactsQuery(bot, CONTACTS_CAP + 1), jawafMembers(bot.workspaceId)])
    const labels = fieldLabels(bot)
    return {
        rows: rows.slice(0, CONTACTS_CAP).map((r) => toContactRow(r.k, r.assignedToName ?? null, labels)),
        capped: rows.length > CONTACTS_CAP,
        members,
        today: nepalDay(new Date()),
    }
}

/** One contact of this bot (after a save). */
export async function botContact(bot: BotRow, id: string): Promise<JawafContactRow> {
    const [r] = await db.select({ k: jawafContact, assignedToName: user.name }).from(jawafContact)
        .leftJoin(user, eq(user.id, jawafContact.assignedToId))
        .where(and(eq(jawafContact.id, id), eq(jawafContact.botId, bot.id), eq(jawafContact.workspaceId, bot.workspaceId))).limit(1)
    if (!r) throw new AppError("notfound", "That contact could not be found. It may have been deleted.")
    return toContactRow(r.k, r.assignedToName ?? null, fieldLabels(bot))
}

export interface ContactPatch {
    status?: JawafContactStatus
    notes?: string
    /** `YYYY-MM-DD` (Nepal) or null to clear. */
    followUpDay?: string | null
    assignedToId?: string | null
}

/**
 * Save the owner's changes to one contact. Returns the contact before the change (to tell whether the assignee is new).
 * An assignee must be a member of the bot's workspace with Jawaf access.
 */
export async function updateBotContact(bot: BotRow, id: string, patch: ContactPatch): Promise<{ before: JawafContactRow; after: JawafContactRow }> {
    const before = await botContact(bot, id)
    if (patch.assignedToId) {
        const members = await jawafMembers(bot.workspaceId)
        if (!members.some((m) => m.id === patch.assignedToId)) throw new AppError("validation", "That person is not in this workspace or cannot use Jawaf.")
    }
    const set: Partial<typeof jawafContact.$inferInsert> = { updatedAt: new Date() }
    if (patch.status !== undefined) set.status = patch.status
    if (patch.notes !== undefined) set.notes = patch.notes
    if (patch.followUpDay !== undefined) set.followUpAt = patch.followUpDay ? nepalDayStartInstant(patch.followUpDay) : null
    if (patch.assignedToId !== undefined) set.assignedToId = patch.assignedToId
    await db.update(jawafContact).set(set)
        .where(and(eq(jawafContact.id, id), eq(jawafContact.botId, bot.id), eq(jawafContact.workspaceId, bot.workspaceId)))
    return { before, after: await botContact(bot, id) }
}

/** Every contact of the bot as a CSV (its own field labels as columns, custom fields included). */
export async function botContactsCsv(bot: BotRow): Promise<JawafCsvFile> {
    const labels = fieldLabels(bot)
    const rows = (await contactsQuery(bot, CSV_CAP)).map((r) => toContactRow(r.k, r.assignedToName ?? null, labels))
    // The bot's fields, plus any stored key no longer in its settings (a removed custom field keeps its column).
    const keys = [...labels]
    for (const r of rows) for (const f of r.fields) if (!keys.some((k) => k.key === f.key)) keys.push({ key: f.key, label: f.label })
    const columns: CsvColumn<JawafContactRow>[] = [
        ...keys.map(({ key, label }) => ({ header: label, value: (r: JawafContactRow) => r.fields.find((f) => f.key === key)?.value ?? "" })),
        { header: "Status", value: (r) => JAWAF_CONTACT_STATUS_LABELS[r.status] },
        { header: "Follow up on", value: (r) => r.followUpDay ?? "" },
        { header: "Assigned to", value: (r) => r.assignedToName ?? "" },
        { header: "Notes", value: (r) => r.notes },
        { header: "Summary", value: (r) => r.summary ?? "" },
        { header: "Channel", value: (r) => JAWAF_CHANNEL_LABELS[r.channel] },
        { header: "Left on (Nepal time)", value: (r) => new Date(r.createdAt).toLocaleString("en-GB", { timeZone: TIME_ZONE, hour12: false }) },
    ]
    const base = `${bot.slug}-contacts`
    return { filename: csvFilename(base), csv: toCsv(rows, columns), rows: rows.length }
}
