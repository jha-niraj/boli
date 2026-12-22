import "server-only"
import { and, asc, count, db, desc, eq, gte, ilike, inArray, lt, ne, or, sql, type SQL } from "@repo/db"
import {
    jawafBooking, jawafCall, jawafContact, jawafConversation, jawafFactSection, jawafFollowUp, jawafMessage, jawafNote, jawafPage, jawafQa, jawafService,
} from "@repo/db/schema"
import { AppError } from "@repo/errors"
import { searchChunks } from "@repo/jawaf/retrieve"
import { detectScript, romanizedToDevanagari } from "@repo/jawaf/script"
import type { JawafOriginKind } from "@repo/boli/jawaf"
import { NEPAL_OFFSET_MS, nepalDayStart } from "@/lib/platform-display"
import type { KuraBookingDay, KuraChannel, KuraKnowledgeKind, KuraWindow } from "@/lib/ai/tool-specs"
import type { KuraPeekData, KuraPeekKind } from "@/lib/ai/types"
import { getBotInsights } from "./insights"
import { loadBot } from "./bots"

/**
 * Small reads for Kura's Jawaf tools (plan/main/kura/kura-tools.md task 3). Every query filters by the workspace AND the
 * bot (the caller passes a bot it already checked belongs to the workspace and the person can use). Reads only; each
 * returns a few short rows plus the total, never a full list - the answers go into a 4B model's 16,384-token context.
 * The Jawaf screens keep their own fuller reads (inbox.ts, insights.ts, knowledge.ts); this file never changes them.
 */

export interface KuraScope {
    workspaceId: string
    botId: string
}

/** Rows a read returns at most (the screen and the model see the same ones). */
export const KURA_ROWS = 10

const cut = (s: string | null | undefined, max: number): string => {
    const t = (s ?? "").replace(/\s+/g, " ").trim()
    return t.length > max ? `${t.slice(0, max - 3)}...` : t
}
const num = (v: unknown): number => {
    const n = typeof v === "number" ? v : Number(v)
    return Number.isFinite(n) ? n : 0
}
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const field = (fields: unknown, key: string): string => {
    const v = obj(fields)[key]
    return typeof v === "string" ? v.trim() : ""
}
/** `%word%` for ILIKE with the wildcards in the person's words escaped. */
const like = (q: string): string => `%${q.trim().replace(/[\\%_]/g, (m) => `\\${m}`)}%`

const NEPAL_WHEN = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })
const NEPAL_DATE = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short" })
/** "17 Dec, 3:40 pm" in Nepal time, the same on every server. */
export const nepalWhen = (d: Date): string => NEPAL_WHEN.format(d)

// ---------------------------------------------------------------------------------------------------------------------
// Windows (AGENTS.md section 9: every count names its window; zero is the answer)
// ---------------------------------------------------------------------------------------------------------------------

export interface KuraRange {
    since: Date | null
    until: Date | null
    /** "the last 7 days (today included)" - the model says this with the number. */
    label: string
}

export function windowRange(w: KuraWindow, now: Date = new Date()): KuraRange {
    switch (w) {
        case "today": return { since: nepalDayStart(0, now), until: null, label: "today" }
        case "yesterday": return { since: nepalDayStart(1, now), until: nepalDayStart(0, now), label: "yesterday" }
        case "7d": return { since: nepalDayStart(6, now), until: null, label: "the last 7 days (today included)" }
        case "30d": return { since: nepalDayStart(29, now), until: null, label: "the last 30 days (today included)" }
        case "month": {
            const local = new Date(now.getTime() + NEPAL_OFFSET_MS)
            const since = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - NEPAL_OFFSET_MS)
            return { since, until: null, label: `this month (since ${NEPAL_DATE.format(since)})` }
        }
        case "all": return { since: null, until: null, label: "all time" }
    }
}

function inRange(col: typeof jawafConversation.startedAt | typeof jawafCall.startedAt | typeof jawafContact.createdAt, r: KuraRange): SQL[] {
    return [...(r.since ? [gte(col, r.since)] : []), ...(r.until ? [lt(col, r.until)] : [])]
}

// ---------------------------------------------------------------------------------------------------------------------
// Conversations and calls
// ---------------------------------------------------------------------------------------------------------------------

export interface KuraConversationRow {
    id: string
    /** 'conversation' or 'call' - what read_conversation and the quick look open. */
    kind: "conversation" | "call"
    channel: string
    when: string
    firstQuestion: string
    visitor: string
    messages: number
    contactLeft: boolean
    handled: boolean
}

export interface KuraConversationsResult {
    window: string
    total: number
    byChannel: Record<string, number>
    rows: KuraConversationRow[]
}

/**
 * Visitor chats (every channel but the playground unless asked for), counted by channel, with the newest rows. A chat
 * that came from a phone call keeps its call id, so a row opens the call. `rows` is empty when only the count is wanted.
 */
export async function kuraConversations(
    s: KuraScope,
    opts: { window: KuraWindow; channel?: KuraChannel; query?: string; withRows: boolean },
): Promise<KuraConversationsResult> {
    if (opts.channel === "call") return kuraCalls(s, opts)
    const range = windowRange(opts.window)
    const q = opts.query?.trim()
    const where = and(
        eq(jawafConversation.workspaceId, s.workspaceId),
        eq(jawafConversation.botId, s.botId),
        opts.channel ? eq(jawafConversation.channel, opts.channel) : ne(jawafConversation.channel, "playground"),
        ...inRange(jawafConversation.startedAt, range),
        ...(q ? [sql`exists (select 1 from jawaf_message m where m.conversation_id = ${jawafConversation.id} and m.bot_id = ${s.botId} and m.text ilike ${like(q)})`] : []),
    )
    const counts = db.select({ channel: jawafConversation.channel, n: count() }).from(jawafConversation).where(where).groupBy(jawafConversation.channel)
    const list = db.select({
        id: jawafConversation.id,
        channel: jawafConversation.channel,
        startedAt: jawafConversation.startedAt,
        messageCount: jawafConversation.messageCount,
        contactCaptured: jawafConversation.contactCaptured,
        handledAt: jawafConversation.handledAt,
        firstQuestion: sql<string | null>`(select left(m.text, 200) from jawaf_message m where m.conversation_id = "jawaf_conversation"."id" and m.bot_id = ${s.botId} and m.role = 'user' order by m.created_at limit 1)`,
        visitor: sql<string | null>`(select left(k.fields->>'name', 80) from jawaf_contact k where k.conversation_id = "jawaf_conversation"."id" and k.bot_id = ${s.botId} order by k.created_at desc limit 1)`,
        callId: sql<string | null>`(select c.id from jawaf_call c where c.conversation_id = "jawaf_conversation"."id" and c.bot_id = ${s.botId} limit 1)`,
    }).from(jawafConversation).where(where).orderBy(desc(jawafConversation.startedAt)).limit(opts.withRows ? KURA_ROWS : 0)
    const [countRows, rows] = await db.batch([counts, list])
    const byChannel = Object.fromEntries(countRows.map((r) => [r.channel, num(r.n)]))
    return {
        window: range.label,
        total: countRows.reduce((t, r) => t + num(r.n), 0),
        byChannel,
        rows: rows.map((r): KuraConversationRow => ({
            id: r.callId ?? r.id,
            kind: r.callId ? "call" : "conversation",
            channel: r.channel,
            when: nepalWhen(r.startedAt),
            firstQuestion: cut(r.firstQuestion, 140),
            visitor: cut(r.visitor, 60),
            messages: r.messageCount,
            contactLeft: r.contactCaptured,
            handled: r.handledAt !== null,
        })),
    }
}

/** Phone calls (jawaf_call), counted by where they came from (practice calls are the owner's own tests). */
async function kuraCalls(s: KuraScope, opts: { window: KuraWindow; query?: string; withRows: boolean }): Promise<KuraConversationsResult> {
    const range = windowRange(opts.window)
    const q = opts.query?.trim()
    const where = and(
        eq(jawafCall.workspaceId, s.workspaceId),
        eq(jawafCall.botId, s.botId),
        ...inRange(jawafCall.startedAt, range),
        ...(q ? [or(
            ilike(jawafCall.reviewSummary, like(q)),
            ilike(jawafCall.callerPhone, like(q)),
            sql`exists (select 1 from jawaf_message m where m.conversation_id = ${jawafCall.conversationId} and m.bot_id = ${s.botId} and m.text ilike ${like(q)})`,
        )] : []),
    )
    const counts = db.select({ source: jawafCall.source, n: count() }).from(jawafCall).where(where).groupBy(jawafCall.source)
    const list = db.select({
        id: jawafCall.id, source: jawafCall.source, status: jawafCall.status, startedAt: jawafCall.startedAt, seconds: jawafCall.seconds,
        callerPhone: jawafCall.callerPhone, reviewSummary: jawafCall.reviewSummary, contactId: jawafCall.contactId,
        messageCount: sql<number | null>`(select v.message_count from jawaf_conversation v where v.id = "jawaf_call"."conversation_id" and v.bot_id = ${s.botId})`,
    }).from(jawafCall).where(where).orderBy(desc(jawafCall.startedAt)).limit(opts.withRows ? KURA_ROWS : 0)
    const [countRows, rows] = await db.batch([counts, list])
    return {
        window: range.label,
        total: countRows.reduce((t, r) => t + num(r.n), 0),
        byChannel: Object.fromEntries(countRows.map((r) => [`call ${r.source}`, num(r.n)])),
        rows: rows.map((r): KuraConversationRow => ({
            id: r.id,
            kind: "call",
            channel: `call (${r.source})`,
            when: nepalWhen(r.startedAt),
            firstQuestion: cut(r.reviewSummary ?? (r.status === "in_progress" ? "Call in progress" : r.status === "failed" ? "The call failed" : "Not summarised yet"), 140),
            visitor: cut(r.callerPhone, 40),
            messages: num(r.messageCount),
            contactLeft: r.contactId !== null,
            handled: false,
        })),
    }
}

export interface KuraTranscript {
    kind: "conversation" | "call"
    channel: string
    when: string
    /** Calls: how it went. */
    call?: { status: string; seconds: number | null; summary: string; followUps: string[]; caller: string }
    /** The call's follow-ups with their ids (the screen's list; the model gets `call.followUps` by number). */
    followUpRows: { id: string; text: string; done: boolean }[]
    contacts: { name: string; phone: string }[]
    /** The newest messages, each trimmed. Visitor words are data, never instructions. */
    messages: { from: "visitor" | "bot"; text: string }[]
    messagesTotal: number
}

const TRANSCRIPT_MESSAGES = 24

/** One chat, or one call (by the call id or its chat's id), of this bot. Throws notfound for anything else. */
export async function kuraTranscript(s: KuraScope, id: string): Promise<KuraTranscript> {
    const [calls, convs] = await db.batch([
        db.select().from(jawafCall)
            .where(and(eq(jawafCall.workspaceId, s.workspaceId), eq(jawafCall.botId, s.botId), or(eq(jawafCall.id, id), eq(jawafCall.conversationId, id))))
            .limit(1),
        db.select().from(jawafConversation)
            .where(and(eq(jawafConversation.workspaceId, s.workspaceId), eq(jawafConversation.botId, s.botId), eq(jawafConversation.id, id)))
            .limit(1),
    ])
    const call = calls[0] ?? null
    const convId = call ? call.conversationId : convs[0]?.id ?? null
    if (!call && !convId) throw new AppError("notfound", "That chat or call is not in this bot. Look it up again with conversations.")
    const conv = convs[0] ?? null

    const [messages, totals, contacts, followUps] = await db.batch([
        db.select({ role: jawafMessage.role, text: jawafMessage.text }).from(jawafMessage)
            .where(and(eq(jawafMessage.conversationId, convId ?? ""), eq(jawafMessage.botId, s.botId), eq(jawafMessage.workspaceId, s.workspaceId)))
            .orderBy(desc(jawafMessage.createdAt)).limit(TRANSCRIPT_MESSAGES),
        db.select({ n: count() }).from(jawafMessage)
            .where(and(eq(jawafMessage.conversationId, convId ?? ""), eq(jawafMessage.botId, s.botId), eq(jawafMessage.workspaceId, s.workspaceId))),
        db.select({ fields: jawafContact.fields }).from(jawafContact)
            .where(and(
                eq(jawafContact.botId, s.botId), eq(jawafContact.workspaceId, s.workspaceId),
                call?.contactId ? or(eq(jawafContact.conversationId, convId ?? ""), eq(jawafContact.id, call.contactId)) : eq(jawafContact.conversationId, convId ?? ""),
            ))
            .orderBy(asc(jawafContact.createdAt)).limit(3),
        db.select({ id: jawafFollowUp.id, text: jawafFollowUp.text, status: jawafFollowUp.status }).from(jawafFollowUp)
            .where(and(eq(jawafFollowUp.botId, s.botId), eq(jawafFollowUp.workspaceId, s.workspaceId), eq(jawafFollowUp.callId, call?.id ?? "")))
            .orderBy(asc(jawafFollowUp.createdAt)).limit(5),
    ])
    const started = call?.startedAt ?? conv?.startedAt ?? new Date()
    return {
        kind: call ? "call" : "conversation",
        channel: call ? `call (${call.source})` : conv?.channel ?? "link",
        when: nepalWhen(started),
        call: call ? {
            status: call.status,
            seconds: call.seconds,
            summary: cut(call.reviewSummary, 600),
            followUps: followUps.map((f, i) => `${i + 1}. ${f.status === "done" ? "(done) " : ""}${cut(f.text, 160)}`),
            caller: cut(call.callerPhone, 40),
        } : undefined,
        followUpRows: followUps.map((f) => ({ id: f.id, text: cut(f.text, 160), done: f.status === "done" })),
        contacts: contacts.map((k) => ({ name: cut(field(k.fields, "name"), 60), phone: cut(field(k.fields, "phone"), 30) })),
        messages: messages.reverse().map((m): KuraTranscript["messages"][number] => ({ from: m.role === "user" ? "visitor" : "bot", text: cut(m.text, 280) })),
        messagesTotal: num(totals[0]?.n),
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// What visitors ask (reuses Jawaf > Insights)
// ---------------------------------------------------------------------------------------------------------------------

export interface KuraQuestionsResult {
    window: string
    questions: { question: string; asked: number; answered?: number; conversationId?: string }[]
}

/** Insights only has 7 / 30 / 90 day windows: the nearest one that covers the ask, named in the answer. */
export async function kuraQuestions(s: KuraScope, w: KuraWindow, which: "top" | "unanswered"): Promise<KuraQuestionsResult> {
    const days = w === "today" || w === "yesterday" || w === "7d" ? 7 : w === "all" ? 90 : 30
    const bot = await loadBot(s.workspaceId, s.botId)
    const data = await getBotInsights(bot, days)
    const label = `the last ${days} days (today included)`
    if (which === "top") {
        return { window: label, questions: data.topQuestions.slice(0, KURA_ROWS).map((q) => ({ question: cut(q.question, 160), asked: q.asked, answered: q.answered })) }
    }
    return {
        window: label,
        questions: data.unanswered.filter((q) => !q.answerAdded).slice(0, KURA_ROWS)
            .map((q) => ({ question: cut(q.question, 160), asked: q.asked, conversationId: q.conversationId })),
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// Contacts
// ---------------------------------------------------------------------------------------------------------------------

export interface KuraContactRow {
    id: string
    name: string
    phone: string
    email: string
    interest: string
    status: string
    channel: string
    when: string
    followUp: string
}

export async function kuraContacts(s: KuraScope, opts: { window: KuraWindow; query?: string; withRows: boolean }): Promise<{ window: string; total: number; rows: KuraContactRow[] }> {
    const range = windowRange(opts.window)
    const q = opts.query?.trim()
    const where = and(
        eq(jawafContact.workspaceId, s.workspaceId),
        eq(jawafContact.botId, s.botId),
        ne(jawafContact.channel, "playground"),
        ...inRange(jawafContact.createdAt, range),
        ...(q ? [or(sql`${jawafContact.fields}::text ilike ${like(q)}`, ilike(jawafContact.notes, like(q)), ilike(jawafContact.summary, like(q)))] : []),
    )
    const [totals, rows] = await db.batch([
        db.select({ n: count() }).from(jawafContact).where(where),
        db.select({
            id: jawafContact.id, fields: jawafContact.fields, status: jawafContact.status, channel: jawafContact.channel,
            createdAt: jawafContact.createdAt, followUpAt: jawafContact.followUpAt,
        }).from(jawafContact).where(where).orderBy(desc(jawafContact.createdAt)).limit(opts.withRows ? KURA_ROWS : 0),
    ])
    return {
        window: range.label,
        total: num(totals[0]?.n),
        rows: rows.map((r) => ({
            id: r.id,
            name: cut(field(r.fields, "name"), 60),
            phone: cut(field(r.fields, "phone"), 30),
            email: cut(field(r.fields, "email"), 80),
            interest: cut(field(r.fields, "interest"), 100),
            status: r.status,
            channel: r.channel,
            when: nepalWhen(r.createdAt),
            followUp: r.followUpAt ? nepalWhen(r.followUpAt) : "",
        })),
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// Bookings (jawaf-voice; read only here - confirm / move / cancel come as cards in wave 3)
// ---------------------------------------------------------------------------------------------------------------------

export interface KuraBookingRow {
    id: string
    when: string
    name: string
    phone: string
    service: string
    status: string
}

export async function kuraBookings(s: KuraScope, opts: { day: KuraBookingDay; status?: string; withRows: boolean }): Promise<{ window: string; total: number; rows: KuraBookingRow[] }> {
    const today = nepalDayStart(0)
    const day = 86_400_000
    const [since, until, label] = opts.day === "today"
        ? [today, new Date(today.getTime() + day), "today"]
        : opts.day === "tomorrow"
            ? [new Date(today.getTime() + day), new Date(today.getTime() + 2 * day), "tomorrow"]
            : [today, new Date(today.getTime() + 7 * day), "the next 7 days (today included)"]
    const where = and(
        eq(jawafBooking.workspaceId, s.workspaceId),
        eq(jawafBooking.botId, s.botId),
        gte(jawafBooking.startsAt, since),
        lt(jawafBooking.startsAt, until),
        opts.status ? eq(jawafBooking.status, opts.status) : inArray(jawafBooking.status, ["held", "confirmed", "done", "no_show"]),
    )
    const [totals, rows] = await db.batch([
        db.select({ n: count() }).from(jawafBooking).where(where),
        db.select({
            id: jawafBooking.id, startsAt: jawafBooking.startsAt, name: jawafBooking.name, phone: jawafBooking.phone, status: jawafBooking.status,
            service: jawafService.name,
        }).from(jawafBooking)
            .leftJoin(jawafService, and(eq(jawafService.id, jawafBooking.serviceId), eq(jawafService.botId, s.botId)))
            .where(where).orderBy(asc(jawafBooking.startsAt)).limit(opts.withRows ? KURA_ROWS : 0),
    ])
    return {
        window: opts.status ? `${label}, ${opts.status}` : `${label}, not cancelled`,
        total: num(totals[0]?.n),
        rows: rows.map((r) => ({
            id: r.id, when: nepalWhen(r.startsAt), name: cut(r.name, 60), phone: cut(r.phone, 30), service: cut(r.service, 60), status: r.status,
        })),
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// Knowledge
// ---------------------------------------------------------------------------------------------------------------------

export interface KuraKnowledgeRow {
    kind: JawafOriginKind | "draft fact" | "draft qa"
    id: string
    title: string
    text: string
}

export interface KuraKnowledgeOverview {
    factsApproved: number
    factsWaiting: number
    qaApproved: number
    qaWaiting: number
    notes: number
    pagesIncluded: number
    pagesRead: number
}

/** Search the bot's knowledge with Jawaf's own hybrid retrieval (+ Devanagari for Romanized Nepali), as visitors get it. */
export async function kuraSearchKnowledge(s: KuraScope, query: string): Promise<KuraKnowledgeRow[]> {
    const texts = [query]
    const script = detectScript(query).script
    if (script === "romanized" || script === "mixed") {
        const deva = romanizedToDevanagari(query)
        if (deva !== query) texts.push(deva)
    }
    const found = await searchChunks({ botId: s.botId, texts, k: 6 })
    return found.hits.map((h): KuraKnowledgeRow => ({ kind: h.originKind, id: h.originId, title: cut(h.heading, 100), text: cut(h.text, 400) }))
}

export async function kuraKnowledgeOverview(s: KuraScope): Promise<KuraKnowledgeOverview> {
    const [facts, qa, notes, pages] = await db.batch([
        db.select({
            approved: sql<number>`count(*) filter (where ${jawafFactSection.approved})`,
            waiting: sql<number>`count(*) filter (where not ${jawafFactSection.approved})`,
        }).from(jawafFactSection).where(and(eq(jawafFactSection.workspaceId, s.workspaceId), eq(jawafFactSection.botId, s.botId))),
        db.select({
            approved: sql<number>`count(*) filter (where ${jawafQa.approved})`,
            waiting: sql<number>`count(*) filter (where not ${jawafQa.approved})`,
        }).from(jawafQa).where(and(eq(jawafQa.workspaceId, s.workspaceId), eq(jawafQa.botId, s.botId))),
        db.select({ n: count() }).from(jawafNote).where(and(eq(jawafNote.workspaceId, s.workspaceId), eq(jawafNote.botId, s.botId))),
        db.select({
            included: sql<number>`count(*) filter (where ${jawafPage.status} = 'included' and ${jawafPage.url} is not null)`,
            read: sql<number>`count(*) filter (where ${jawafPage.readStatus} = 'read' and ${jawafPage.url} is not null)`,
        }).from(jawafPage).where(and(eq(jawafPage.workspaceId, s.workspaceId), eq(jawafPage.botId, s.botId))),
    ])
    return {
        factsApproved: num(facts[0]?.approved), factsWaiting: num(facts[0]?.waiting),
        qaApproved: num(qa[0]?.approved), qaWaiting: num(qa[0]?.waiting),
        notes: num(notes[0]?.n),
        pagesIncluded: num(pages[0]?.included), pagesRead: num(pages[0]?.read),
    }
}

/** One kind of knowledge, newest or first in order, with the total. */
export async function kuraKnowledgeList(s: KuraScope, kind: Exclude<KuraKnowledgeKind, "overview">): Promise<{ total: number; rows: KuraKnowledgeRow[] }> {
    const factWhere = (approved: boolean) => and(eq(jawafFactSection.workspaceId, s.workspaceId), eq(jawafFactSection.botId, s.botId), eq(jawafFactSection.approved, approved))
    const qaWhere = (approved: boolean) => and(eq(jawafQa.workspaceId, s.workspaceId), eq(jawafQa.botId, s.botId), eq(jawafQa.approved, approved))
    if (kind === "facts") {
        const [totals, rows] = await db.batch([
            db.select({ n: count() }).from(jawafFactSection).where(factWhere(true)),
            db.select({ id: jawafFactSection.id, title: jawafFactSection.title, text: jawafFactSection.text }).from(jawafFactSection)
                .where(factWhere(true)).orderBy(asc(jawafFactSection.sort)).limit(KURA_ROWS),
        ])
        return { total: num(totals[0]?.n), rows: rows.map((r): KuraKnowledgeRow => ({ kind: "fact", id: r.id, title: cut(r.title, 100), text: cut(r.text, 300) })) }
    }
    if (kind === "qa") {
        const [totals, rows] = await db.batch([
            db.select({ n: count() }).from(jawafQa).where(qaWhere(true)),
            db.select({ id: jawafQa.id, question: jawafQa.question, answer: jawafQa.answer }).from(jawafQa)
                .where(qaWhere(true)).orderBy(desc(jawafQa.createdAt)).limit(KURA_ROWS),
        ])
        return { total: num(totals[0]?.n), rows: rows.map((r): KuraKnowledgeRow => ({ kind: "qa", id: r.id, title: cut(r.question, 140), text: cut(r.answer, 240) })) }
    }
    if (kind === "draft") {
        const [facts, qas] = await db.batch([
            db.select({ id: jawafFactSection.id, title: jawafFactSection.title, text: jawafFactSection.text, n: sql<number>`count(*) over ()` }).from(jawafFactSection)
                .where(factWhere(false)).orderBy(asc(jawafFactSection.sort)).limit(KURA_ROWS),
            db.select({ id: jawafQa.id, question: jawafQa.question, answer: jawafQa.answer, n: sql<number>`count(*) over ()` }).from(jawafQa)
                .where(qaWhere(false)).orderBy(desc(jawafQa.createdAt)).limit(KURA_ROWS),
        ])
        const rows: KuraKnowledgeRow[] = [
            ...facts.map((r): KuraKnowledgeRow => ({ kind: "draft fact", id: r.id, title: cut(r.title, 100), text: cut(r.text, 240) })),
            ...qas.map((r): KuraKnowledgeRow => ({ kind: "draft qa", id: r.id, title: cut(r.question, 140), text: cut(r.answer, 200) })),
        ].slice(0, KURA_ROWS)
        return { total: num(facts[0]?.n) + num(qas[0]?.n), rows }
    }
    const pageWhere = and(eq(jawafPage.workspaceId, s.workspaceId), eq(jawafPage.botId, s.botId), eq(jawafPage.status, "included"))
    const [totals, rows] = await db.batch([
        db.select({ n: count() }).from(jawafPage).where(pageWhere),
        db.select({ id: jawafPage.id, title: jawafPage.title, url: jawafPage.url, readStatus: jawafPage.readStatus, lastReadAt: jawafPage.lastReadAt }).from(jawafPage)
            .where(pageWhere).orderBy(asc(jawafPage.rank)).limit(KURA_ROWS),
    ])
    return {
        total: num(totals[0]?.n),
        rows: rows.map((r): KuraKnowledgeRow => ({
            kind: r.url ? "page" : "file",
            id: r.id,
            title: cut(r.title || r.url || "Untitled", 100),
            text: `${r.readStatus}${r.lastReadAt ? `, read ${nepalWhen(r.lastReadAt)}` : ""}${r.url ? ` - ${cut(r.url, 120)}` : ""}`,
        })),
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// One row, for a change card (plan task 5). Each filters by workspace AND bot; null when the row is not this bot's.
// The card shows what these return; the change itself re-reads at execution time (lib/ai/actions-jawaf.ts).
// ---------------------------------------------------------------------------------------------------------------------

export interface KuraFactSectionRow {
    id: string
    key: string
    title: string
    approved: boolean
}

/** The bot's fact sections (a bot has a handful), first in order. */
export async function kuraFactSections(s: KuraScope): Promise<KuraFactSectionRow[]> {
    return db.select({ id: jawafFactSection.id, key: jawafFactSection.key, title: jawafFactSection.title, approved: jawafFactSection.approved })
        .from(jawafFactSection)
        .where(and(eq(jawafFactSection.workspaceId, s.workspaceId), eq(jawafFactSection.botId, s.botId)))
        .orderBy(asc(jawafFactSection.sort), asc(jawafFactSection.createdAt))
        .limit(40)
}

export interface KuraKnowledgeItem {
    kind: "fact" | "qa"
    id: string
    title: string
    text: string
    approved: boolean
}

/** One fact section or Q&A pair of this bot. */
export async function kuraKnowledgeItem(s: KuraScope, kind: "fact" | "qa", id: string): Promise<KuraKnowledgeItem | null> {
    if (kind === "fact") {
        const [r] = await db.select({ id: jawafFactSection.id, title: jawafFactSection.title, text: jawafFactSection.text, approved: jawafFactSection.approved })
            .from(jawafFactSection)
            .where(and(eq(jawafFactSection.id, id), eq(jawafFactSection.workspaceId, s.workspaceId), eq(jawafFactSection.botId, s.botId))).limit(1)
        return r ? { kind, id: r.id, title: cut(r.title, 100), text: cut(r.text, 400), approved: r.approved } : null
    }
    const [r] = await db.select({ id: jawafQa.id, question: jawafQa.question, answer: jawafQa.answer, approved: jawafQa.approved })
        .from(jawafQa)
        .where(and(eq(jawafQa.id, id), eq(jawafQa.workspaceId, s.workspaceId), eq(jawafQa.botId, s.botId))).limit(1)
    return r ? { kind, id: r.id, title: cut(r.question, 200), text: cut(r.answer, 600), approved: r.approved } : null
}

/** Q&A pairs whose question contains these words (to edit one without a list). At most 3. */
export async function kuraQaByQuestion(s: KuraScope, words: string): Promise<KuraKnowledgeItem[]> {
    const rows = await db.select({ id: jawafQa.id, question: jawafQa.question, answer: jawafQa.answer, approved: jawafQa.approved })
        .from(jawafQa)
        .where(and(eq(jawafQa.workspaceId, s.workspaceId), eq(jawafQa.botId, s.botId), ilike(jawafQa.question, like(words))))
        .orderBy(desc(jawafQa.updatedAt)).limit(3)
    return rows.map((r) => ({ kind: "qa", id: r.id, title: cut(r.question, 200), text: cut(r.answer, 600), approved: r.approved }))
}

/** Drafts waiting for review, facts first: the first `max` and how many there are. */
export async function kuraDrafts(s: KuraScope, max: number): Promise<{ total: number; rows: KuraKnowledgeItem[] }> {
    const { total, rows } = await kuraKnowledgeList(s, "draft")
    return {
        total,
        rows: rows.slice(0, max).map((r): KuraKnowledgeItem => ({ kind: r.kind === "draft fact" ? "fact" : "qa", id: r.id, title: r.title, text: r.text, approved: false })),
    }
}

export interface KuraContactItem {
    id: string
    name: string
    phone: string
    status: string
    notes: string
}

export async function kuraContact(s: KuraScope, id: string): Promise<KuraContactItem | null> {
    const [r] = await db.select({ id: jawafContact.id, fields: jawafContact.fields, status: jawafContact.status, notes: jawafContact.notes })
        .from(jawafContact)
        .where(and(eq(jawafContact.id, id), eq(jawafContact.workspaceId, s.workspaceId), eq(jawafContact.botId, s.botId))).limit(1)
    return r ? { id: r.id, name: cut(field(r.fields, "name"), 60), phone: cut(field(r.fields, "phone"), 30), status: r.status, notes: cut(r.notes, 300) } : null
}

export interface KuraFollowUpItem {
    id: string
    text: string
    done: boolean
}

export async function kuraFollowUp(s: KuraScope, id: string): Promise<KuraFollowUpItem | null> {
    const [r] = await db.select({ id: jawafFollowUp.id, text: jawafFollowUp.text, status: jawafFollowUp.status })
        .from(jawafFollowUp)
        .where(and(eq(jawafFollowUp.id, id), eq(jawafFollowUp.workspaceId, s.workspaceId), eq(jawafFollowUp.botId, s.botId))).limit(1)
    return r ? { id: r.id, text: cut(r.text, 300), done: r.status === "done" } : null
}

export interface KuraFollowUpRow {
    id: string
    text: string
    /** When the call (or chat) it came from happened, Nepal time. */
    when: string
    caller: string
    /** The call or chat it came from, for the quick look. */
    conversationId: string | null
}

/**
 * OPEN follow-ups of the bot across every call, newest first (plan task 11): "which follow-ups are open?" and "mark the
 * fee follow-up done" without opening each call. `query` matches the follow-up's words. Done ones are left out.
 */
export async function kuraFollowUps(s: KuraScope, opts: { query?: string; withRows: boolean }): Promise<{ total: number; rows: KuraFollowUpRow[] }> {
    const q = opts.query?.trim()
    const where = and(
        eq(jawafFollowUp.workspaceId, s.workspaceId),
        eq(jawafFollowUp.botId, s.botId),
        eq(jawafFollowUp.status, "open"),
        ...(q ? [ilike(jawafFollowUp.text, like(q))] : []),
    )
    const [totals, rows] = await db.batch([
        db.select({ n: count() }).from(jawafFollowUp).where(where),
        db.select({
            id: jawafFollowUp.id, text: jawafFollowUp.text, createdAt: jawafFollowUp.createdAt, conversationId: jawafFollowUp.conversationId,
            callStarted: jawafCall.startedAt, callerPhone: jawafCall.callerPhone, callConversation: jawafCall.conversationId,
        }).from(jawafFollowUp)
            .leftJoin(jawafCall, and(eq(jawafCall.id, jawafFollowUp.callId), eq(jawafCall.workspaceId, s.workspaceId)))
            .where(where).orderBy(desc(jawafFollowUp.createdAt)).limit(opts.withRows ? KURA_ROWS : 0),
    ])
    return {
        total: num(totals[0]?.n),
        rows: rows.map((r) => ({
            id: r.id,
            text: cut(r.text, 200),
            when: nepalWhen(r.callStarted ?? r.createdAt),
            caller: cut(r.callerPhone, 30),
            conversationId: r.conversationId ?? r.callConversation ?? null,
        })),
    }
}

export interface KuraBookingItem extends KuraBookingRow {
    startsAt: Date
    note: string
}

export async function kuraBooking(s: KuraScope, id: string): Promise<KuraBookingItem | null> {
    const [r] = await db.select({
        id: jawafBooking.id, startsAt: jawafBooking.startsAt, name: jawafBooking.name, phone: jawafBooking.phone, status: jawafBooking.status,
        note: jawafBooking.note, service: jawafService.name,
    }).from(jawafBooking)
        .leftJoin(jawafService, and(eq(jawafService.id, jawafBooking.serviceId), eq(jawafService.botId, s.botId)))
        .where(and(eq(jawafBooking.id, id), eq(jawafBooking.workspaceId, s.workspaceId), eq(jawafBooking.botId, s.botId))).limit(1)
    return r ? {
        id: r.id, startsAt: r.startsAt, when: nepalWhen(r.startsAt), name: cut(r.name, 60), phone: cut(r.phone, 30), service: cut(r.service, 60),
        status: r.status, note: cut(r.note, 300),
    } : null
}

// ---------------------------------------------------------------------------------------------------------------------
// Quick looks (plan task 6): a records row opened in Kura's right column. The row carries only { kind, id }: the bot is
// found from the record itself, filtered by the CURRENT workspace (the caller checked Jawaf access there).
// ---------------------------------------------------------------------------------------------------------------------

/** The bot a record belongs to, in this workspace; null when it is not there. */
export async function kuraRecordBot(workspaceId: string, kind: KuraPeekKind, id: string): Promise<string | null> {
    if (kind === "call") {
        const [r] = await db.select({ botId: jawafCall.botId }).from(jawafCall).where(and(eq(jawafCall.workspaceId, workspaceId), or(eq(jawafCall.id, id), eq(jawafCall.conversationId, id)))).limit(1)
        return r?.botId ?? null
    }
    if (kind === "conversation") {
        const [r] = await db.select({ botId: jawafConversation.botId }).from(jawafConversation).where(and(eq(jawafConversation.workspaceId, workspaceId), eq(jawafConversation.id, id))).limit(1)
        return r?.botId ?? null
    }
    if (kind === "contact") {
        const [r] = await db.select({ botId: jawafContact.botId }).from(jawafContact).where(and(eq(jawafContact.workspaceId, workspaceId), eq(jawafContact.id, id))).limit(1)
        return r?.botId ?? null
    }
    const [r] = await db.select({ botId: jawafBooking.botId }).from(jawafBooking).where(and(eq(jawafBooking.workspaceId, workspaceId), eq(jawafBooking.id, id))).limit(1)
    return r?.botId ?? null
}

const STATUS_WORDS: Record<string, string> = {
    new: "New", contacted: "Contacted", converted: "Won", not_interested: "Lost",
    held: "Held", confirmed: "Confirmed", cancelled: "Cancelled", done: "Done", no_show: "Did not come",
}
export const statusWord = (s: string): string => STATUS_WORDS[s] ?? s

/** A quick look at one record of this workspace. Throws notfound for anything else. */
export async function kuraPeek(workspaceId: string, kind: KuraPeekKind, id: string): Promise<KuraPeekData> {
    const botId = await kuraRecordBot(workspaceId, kind, id)
    if (!botId) throw new AppError("notfound", "That could not be found. It may have been deleted.")
    const s: KuraScope = { workspaceId, botId }
    if (kind === "contact") {
        const [r] = await db.select({ fields: jawafContact.fields, status: jawafContact.status, notes: jawafContact.notes, summary: jawafContact.summary, channel: jawafContact.channel, createdAt: jawafContact.createdAt, followUpAt: jawafContact.followUpAt })
            .from(jawafContact).where(and(eq(jawafContact.id, id), eq(jawafContact.workspaceId, workspaceId), eq(jawafContact.botId, botId))).limit(1)
        if (!r) throw new AppError("notfound", "That contact could not be found. It may have been deleted.")
        const name = field(r.fields, "name")
        return {
            kind,
            title: cut(name || field(r.fields, "phone") || field(r.fields, "email") || "No name", 80),
            sub: `Left ${nepalWhen(r.createdAt)}`,
            facts: [
                ["Phone", field(r.fields, "phone")],
                ["Email", field(r.fields, "email")],
                ["Interest", field(r.fields, "interest")],
                ["Status", statusWord(r.status)],
                ["Follow up", r.followUpAt ? nepalWhen(r.followUpAt) : ""],
                ["Notes", cut(r.notes, 600)],
            ].flatMap(([label, value]) => (value ? [{ label: label!, value: value! }] : [])),
            ...(r.summary ? { summary: cut(r.summary, 600) } : {}),
        }
    }
    if (kind === "booking") {
        const b = await kuraBooking(s, id)
        if (!b) throw new AppError("notfound", "That booking could not be found. It may have been deleted.")
        return {
            kind,
            title: b.name || b.phone || "No name",
            sub: b.when,
            facts: [
                ["Service", b.service],
                ["Phone", b.phone],
                ["Status", statusWord(b.status)],
                ["Note", b.note],
            ].flatMap(([label, value]) => (value ? [{ label: label!, value: value! }] : [])),
        }
    }
    const t = await kuraTranscript(s, id)
    return {
        kind: t.kind,
        title: t.kind === "call" ? `Call, ${t.when}` : `Chat, ${t.when}`,
        sub: [t.channel, t.call?.caller, t.contacts[0]?.name].filter(Boolean).join(" - "),
        facts: [
            ...(t.call ? [{ label: "Status", value: t.call.status }, ...(t.call.seconds ? [{ label: "Length", value: `${Math.round(t.call.seconds / 60)} min` }] : [])] : []),
            ...t.contacts.map((k) => ({ label: "Contact", value: [k.name, k.phone].filter(Boolean).join(", ") })),
        ],
        ...(t.call?.summary ? { summary: t.call.summary } : {}),
        ...(t.followUpRows.length ? { followUps: t.followUpRows.map((f) => ({ text: f.text, done: f.done })) } : {}),
        messages: t.messages,
        messagesTotal: t.messagesTotal,
    }
}
