import "server-only"
import { and, count, db, eq, gte, ne, sql } from "@repo/db"
import { jawafContact, jawafConversation, jawafMessage } from "@repo/db/schema"
import { JAWAF_SCRIPTS, type JawafScript } from "@repo/boli/jawaf"
import { nepalDayKeys, nepalDayStart } from "@/lib/platform-display"
import type {
    JawafInsightsData, JawafInsightsDay, JawafInsightsWindow, JawafScriptCount, JawafTopQuestion, JawafUnansweredQuestion,
} from "@/types/jawaf-insights"
import type { BotRow } from "./bots"

/**
 * Jawaf > Insights for ONE bot (plan/repo/polish/jawaf-complete-round.md task E): visitor channels only (playground
 * tests left out), over the last 7 / 30 / 90 Nepal days, today included. Everything is aggregated in SQL; the six
 * reads run side by side (one Promise.all) and every one filters by the bot AND its workspace. Days with nothing are
 * filled with zeros here (a day with no visitors is a real zero for that day; the page says "no data" for the window).
 */

const TOP_QUESTIONS = 15
const UNANSWERED = 30

/** Timestamps are stored as UTC without a zone; Nepal is a fixed UTC+05:45 (no DST). */
const nepal = (col: typeof jawafConversation.startedAt | typeof jawafMessage.createdAt | typeof jawafContact.createdAt) => sql`(${col} + interval '5 hours 45 minutes')`
const dayOf = (col: Parameters<typeof nepal>[0]) => sql<string>`to_char(${nepal(col)}, 'YYYY-MM-DD')`

const num = (v: unknown): number => {
    const n = typeof v === "number" ? v : Number(v)
    return Number.isFinite(n) ? n : 0
}
/** A raw `timestamp` (no zone, stored as UTC) from db.execute: "2026-12-01 10:00:00.123" -> an ISO instant. */
const iso = (v: unknown): string => {
    if (v instanceof Date) return v.toISOString()
    if (typeof v === "string") {
        const s = v.includes("T") ? v : v.replace(" ", "T")
        const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`)
        if (!Number.isNaN(d.getTime())) return d.toISOString()
    }
    return new Date().toISOString()
}
const str = (v: unknown): string => (typeof v === "string" ? v : "")

/**
 * A reply's outcome: the stored status, or - for rows written before the status column - the answered flag. Only
 * "answered" and "not_found" count as replies; errors and out-of-credit replies are left out of the rates.
 */
const OUTCOME = sql`coalesce(${jawafMessage.status}, case when ${jawafMessage.answered} then 'answered' when ${jawafMessage.answered} = false then 'not_found' end)`

export async function getBotInsights(bot: BotRow, windowDays: JawafInsightsWindow): Promise<JawafInsightsData> {
    const since = nepalDayStart(windowDays - 1)
    const sinceIso = since.toISOString()

    const visitorMessages = and(
        eq(jawafMessage.botId, bot.id), eq(jawafMessage.workspaceId, bot.workspaceId),
        ne(jawafConversation.channel, "playground"), gte(jawafMessage.createdAt, since),
    )
    const convDay = dayOf(jawafConversation.startedAt)
    const msgDay = dayOf(jawafMessage.createdAt)
    const contactDay = dayOf(jawafContact.createdAt)
    const hour = sql<number>`extract(hour from ${nepal(jawafMessage.createdAt)})::int`

    // The questions with the reply that followed each one (the next message in the same conversation).
    const questionsCte = sql`
        WITH m AS (
            SELECT m.id, m.role, m.text, m.created_at, m.conversation_id,
                   lead(m.id) OVER w AS next_id,
                   lead(coalesce(m.status, CASE WHEN m.answered THEN 'answered' WHEN m.answered = false THEN 'not_found' END)) OVER w AS next_status
              FROM jawaf_message m
              JOIN jawaf_conversation c ON c.id = m.conversation_id AND c.bot_id = m.bot_id
             WHERE m.bot_id = ${bot.id} AND m.workspace_id = ${bot.workspaceId}
               AND c.channel <> 'playground' AND m.created_at >= ${sinceIso}::timestamp
            WINDOW w AS (PARTITION BY m.conversation_id ORDER BY m.created_at, m.role DESC, m.id)
        ), q AS (
            SELECT id, text, created_at, conversation_id, next_id, next_status,
                   lower(regexp_replace(regexp_replace(btrim(text), '[[:space:]]+', ' ', 'g'), '[[:space:]?!.,।]+$', '')) AS norm
              FROM m WHERE role = 'user'
        )`

    const [convRows, msgRows, contactRows, scriptHourRows, topRes, unansweredRes] = await Promise.all([
        db.select({ day: convDay, n: count() }).from(jawafConversation)
            .where(and(
                eq(jawafConversation.botId, bot.id), eq(jawafConversation.workspaceId, bot.workspaceId),
                ne(jawafConversation.channel, "playground"), gte(jawafConversation.startedAt, since),
            ))
            .groupBy(convDay),
        db.select({
            day: msgDay,
            answered: sql<number>`count(*) filter (where ${jawafMessage.role} = 'assistant' and ${OUTCOME} = 'answered')::int`,
            notFound: sql<number>`count(*) filter (where ${jawafMessage.role} = 'assistant' and ${OUTCOME} = 'not_found')::int`,
            thumbsUp: sql<number>`count(*) filter (where ${jawafMessage.rating} = 1)::int`,
            thumbsDown: sql<number>`count(*) filter (where ${jawafMessage.rating} = -1)::int`,
        }).from(jawafMessage)
            .innerJoin(jawafConversation, eq(jawafConversation.id, jawafMessage.conversationId))
            .where(visitorMessages)
            .groupBy(msgDay),
        db.select({ day: contactDay, n: count() }).from(jawafContact)
            .where(and(
                eq(jawafContact.botId, bot.id), eq(jawafContact.workspaceId, bot.workspaceId),
                ne(jawafContact.channel, "playground"), gte(jawafContact.createdAt, since),
            ))
            .groupBy(contactDay),
        db.select({ script: jawafMessage.script, hour, n: count() }).from(jawafMessage)
            .innerJoin(jawafConversation, eq(jawafConversation.id, jawafMessage.conversationId))
            .where(and(visitorMessages, eq(jawafMessage.role, "user")))
            .groupBy(jawafMessage.script, hour),
        db.execute(sql`${questionsCte}
            SELECT norm AS key,
                   (array_agg(left(text, 300) ORDER BY created_at DESC))[1] AS question,
                   count(*)::int AS asked,
                   count(*) FILTER (WHERE next_status IN ('answered', 'not_found'))::int AS replies,
                   count(*) FILTER (WHERE next_status = 'answered')::int AS answered
              FROM q WHERE norm <> ''
             GROUP BY norm
             ORDER BY count(*) DESC, max(created_at) DESC
             LIMIT ${TOP_QUESTIONS}`),
        db.execute(sql`${questionsCte}
            SELECT norm AS key,
                   (array_agg(left(text, 300) ORDER BY created_at DESC))[1] AS question,
                   count(*)::int AS asked,
                   max(created_at) AS last_at,
                   (array_agg(next_id ORDER BY created_at DESC))[1] AS message_id,
                   (array_agg(conversation_id ORDER BY created_at DESC))[1] AS conversation_id,
                   bool_or(EXISTS (SELECT 1 FROM jawaf_qa a WHERE a.bot_id = ${bot.id} AND a.workspace_id = ${bot.workspaceId} AND a.source_message_id = q.next_id)) AS answer_added
              FROM q WHERE next_status = 'not_found' AND norm <> ''
             GROUP BY norm
             ORDER BY max(created_at) DESC
             LIMIT ${UNANSWERED}`),
    ])

    const byDay = new Map<string, JawafInsightsDay>(nepalDayKeys(windowDays).map((day) => [day, {
        day, conversations: 0, contacts: 0, answered: 0, notFound: 0, thumbsUp: 0, thumbsDown: 0,
    }]))
    for (const r of convRows) { const d = byDay.get(r.day); if (d) d.conversations = num(r.n) }
    for (const r of contactRows) { const d = byDay.get(r.day); if (d) d.contacts = num(r.n) }
    for (const r of msgRows) {
        const d = byDay.get(r.day)
        if (!d) continue
        d.answered = num(r.answered); d.notFound = num(r.notFound); d.thumbsUp = num(r.thumbsUp); d.thumbsDown = num(r.thumbsDown)
    }
    const days = [...byDay.values()]

    const hours = Array.from({ length: 24 }, () => 0)
    const scriptCounts = new Map<JawafScript | null, number>()
    let questions = 0
    for (const r of scriptHourRows) {
        const n = num(r.n)
        questions += n
        const h = num(r.hour)
        if (h >= 0 && h < 24) hours[h] = (hours[h] ?? 0) + n
        const s = (JAWAF_SCRIPTS as readonly string[]).includes(r.script ?? "") ? (r.script as JawafScript) : null
        scriptCounts.set(s, (scriptCounts.get(s) ?? 0) + n)
    }
    const scripts: JawafScriptCount[] = [...JAWAF_SCRIPTS, null].map((script) => ({ script, count: scriptCounts.get(script) ?? 0 }))

    const sum = (k: keyof Omit<JawafInsightsDay, "day">) => days.reduce((t, d) => t + d[k], 0)
    const answered = sum("answered")
    const notFound = sum("notFound")

    const topQuestions: JawafTopQuestion[] = (topRes.rows as Record<string, unknown>[]).map((r) => ({
        key: str(r.key), question: str(r.question), asked: num(r.asked), replies: num(r.replies), answered: num(r.answered),
    }))
    const unanswered: JawafUnansweredQuestion[] = (unansweredRes.rows as Record<string, unknown>[]).flatMap((r) => {
        const messageId = str(r.message_id)
        return messageId ? [{
            key: str(r.key), question: str(r.question), asked: num(r.asked), lastAskedAt: iso(r.last_at),
            messageId, conversationId: str(r.conversation_id), answerAdded: r.answer_added === true,
        }] : []
    })

    return {
        windowDays,
        days,
        totals: {
            conversations: sum("conversations"),
            questions,
            replies: answered + notFound,
            answered,
            notFound,
            thumbsUp: sum("thumbsUp"),
            thumbsDown: sum("thumbsDown"),
            contacts: sum("contacts"),
        },
        scripts,
        hours,
        topQuestions,
        unanswered,
    }
}
