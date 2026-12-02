import "server-only"
import { and, asc, db, desc, eq, inArray, isNotNull, sql } from "@repo/db"
import { jawafBot, jawafContact, jawafConversation, jawafFactSection, jawafMessage, jawafNote, jawafPage, jawafQa, jawafSource } from "@repo/db/schema"
import { deleteFile, isStorageConfigured } from "@repo/storage"
import type { JawafDataSummary, JawafDeleteResult, JawafExportFile } from "@/types/jawaf-insights"
import { narrowContactFields, type BotRow } from "./bots"
import { nepalDay } from "./inbox"

/**
 * Jawaf > Your data for ONE bot (plan/repo/polish/jawaf-complete-round.md task E): what is stored (counts), one JSON
 * file with everything, and the two deletes the owner chose (2026-12-03): conversations and contacts only, or the bot
 * and everything under it. The caller loaded the bot through `loadBot(workspaceId, botId)`; every statement here filters
 * by the bot AND its workspace again.
 *
 * Every jawaf_* table references jawaf_bot ON DELETE CASCADE (packages/db/src/schema/jawaf.ts): sources, pages, facts,
 * Q&A, notes, chunks (the vectors), jobs, conversations (messages cascade from them), contacts and claims. A prospect
 * keeps its row with bot_id set null. So deleting the bot row deletes the rest in one statement; R2 files are removed
 * after it (a failed database delete leaves the files in place).
 */

const EXPORT_CONVERSATIONS = 5000
const EXPORT_MESSAGES = 30_000
const EXPORT_CONTACTS = 20_000

const num = (v: unknown): number => {
    const n = typeof v === "number" ? v : Number(v)
    return Number.isFinite(n) ? n : 0
}

/** Counts of everything stored for the bot, in ONE round trip (scalar subqueries). Read-only. */
export async function botDataSummary(bot: BotRow): Promise<JawafDataSummary> {
    const b = bot.id
    const w = bot.workspaceId
    const res = await db.execute(sql`
        SELECT
            (SELECT count(*) FROM jawaf_page WHERE bot_id = ${b} AND workspace_id = ${w} AND url IS NOT NULL AND read_status = 'read')::int AS pages,
            (SELECT count(*) FROM jawaf_source WHERE bot_id = ${b} AND workspace_id = ${w} AND file_key IS NOT NULL)::int AS files,
            (SELECT coalesce(sum(file_size), 0) FROM jawaf_source WHERE bot_id = ${b} AND workspace_id = ${w} AND file_key IS NOT NULL)::bigint AS file_bytes,
            (SELECT count(*) FROM jawaf_fact_section WHERE bot_id = ${b} AND workspace_id = ${w})::int AS facts,
            (SELECT count(*) FROM jawaf_qa WHERE bot_id = ${b} AND workspace_id = ${w})::int AS qa,
            (SELECT count(*) FROM jawaf_note WHERE bot_id = ${b} AND workspace_id = ${w})::int AS notes,
            (SELECT count(*) FROM jawaf_chunk WHERE bot_id = ${b} AND workspace_id = ${w})::int AS chunks,
            (SELECT count(*) FROM jawaf_conversation WHERE bot_id = ${b} AND workspace_id = ${w})::int AS conversations,
            (SELECT count(*) FROM jawaf_message WHERE bot_id = ${b} AND workspace_id = ${w})::int AS messages,
            (SELECT count(*) FROM jawaf_contact WHERE bot_id = ${b} AND workspace_id = ${w})::int AS contacts,
            (SELECT min(started_at) FROM jawaf_conversation WHERE bot_id = ${b} AND workspace_id = ${w}) AS first_at
    `)
    const r = (res.rows[0] ?? {}) as Record<string, unknown>
    const first = r.first_at
    let firstConversationAt: string | null = null
    if (first instanceof Date) firstConversationAt = first.toISOString()
    else if (typeof first === "string" && first) {
        const s = first.includes("T") ? first : first.replace(" ", "T")
        const d = new Date(/[zZ]|[+-]\d\d:?\d\d$/.test(s) ? s : `${s}Z`)
        firstConversationAt = Number.isNaN(d.getTime()) ? null : d.toISOString()
    }
    return {
        pages: num(r.pages), files: num(r.files), fileBytes: num(r.file_bytes), facts: num(r.facts), qa: num(r.qa), notes: num(r.notes),
        chunks: num(r.chunks), conversations: num(r.conversations), messages: num(r.messages), contacts: num(r.contacts), firstConversationAt,
    }
}

const isoOrNull = (d: Date | null) => (d ? d.toISOString() : null)

/**
 * Everything for the bot as ONE JSON file: settings, facts, Q&A, notes, the pages list (addresses and titles, not the
 * page text - the website has it), files (names; the files themselves stay downloadable from Knowledge), conversations
 * with their messages, and contacts. Capped at the newest 5,000 conversations / 30,000 messages / 20,000 contacts so
 * the file stays a download a browser can hold; `capped` says when a cap was hit. Six reads in parallel, then one.
 */
export async function exportBotData(bot: BotRow): Promise<JawafExportFile> {

    const [facts, qa, notes, pages, files, conversations, contacts] = await Promise.all([
        db.select().from(jawafFactSection).where(and(eq(jawafFactSection.botId, bot.id), eq(jawafFactSection.workspaceId, bot.workspaceId))).orderBy(asc(jawafFactSection.sort), asc(jawafFactSection.createdAt)),
        db.select().from(jawafQa).where(and(eq(jawafQa.botId, bot.id), eq(jawafQa.workspaceId, bot.workspaceId))).orderBy(asc(jawafQa.createdAt)),
        db.select().from(jawafNote).where(and(eq(jawafNote.botId, bot.id), eq(jawafNote.workspaceId, bot.workspaceId))).orderBy(asc(jawafNote.createdAt)),
        db.select({
            url: jawafPage.url, title: jawafPage.title, status: jawafPage.status, readStatus: jawafPage.readStatus, chars: jawafPage.chars,
            lastReadAt: jawafPage.lastReadAt, sourceKind: jawafSource.kind, fileName: jawafSource.fileName,
        }).from(jawafPage)
            .innerJoin(jawafSource, eq(jawafSource.id, jawafPage.sourceId))
            .where(and(eq(jawafPage.botId, bot.id), eq(jawafPage.workspaceId, bot.workspaceId))).orderBy(asc(jawafPage.rank), asc(jawafPage.createdAt)),
        db.select().from(jawafSource).where(and(and(eq(jawafSource.botId, bot.id), eq(jawafSource.workspaceId, bot.workspaceId)), isNotNull(jawafSource.fileKey))).orderBy(asc(jawafSource.createdAt)),
        db.select().from(jawafConversation).where(and(eq(jawafConversation.botId, bot.id), eq(jawafConversation.workspaceId, bot.workspaceId))).orderBy(desc(jawafConversation.lastAt)).limit(EXPORT_CONVERSATIONS + 1),
        db.select().from(jawafContact).where(and(eq(jawafContact.botId, bot.id), eq(jawafContact.workspaceId, bot.workspaceId))).orderBy(desc(jawafContact.createdAt)).limit(EXPORT_CONTACTS + 1),
    ])

    const convs = conversations.slice(0, EXPORT_CONVERSATIONS)
    const ids = convs.map((c) => c.id)
    const messages = ids.length
        ? await db.select({
            conversationId: jawafMessage.conversationId, role: jawafMessage.role, text: jawafMessage.text, status: jawafMessage.status,
            script: jawafMessage.script, rating: jawafMessage.rating, ratingReason: jawafMessage.ratingReason, createdAt: jawafMessage.createdAt,
        }).from(jawafMessage)
            .where(and(and(eq(jawafMessage.botId, bot.id), eq(jawafMessage.workspaceId, bot.workspaceId)), inArray(jawafMessage.conversationId, ids)))
            .orderBy(desc(jawafMessage.createdAt)).limit(EXPORT_MESSAGES + 1)
        : []
    const msgs = messages.slice(0, EXPORT_MESSAGES)
    const perConv = new Map<string, typeof msgs>()
    for (const m of [...msgs].reverse()) {
        const list = perConv.get(m.conversationId) ?? []
        list.push(m)
        perConv.set(m.conversationId, list)
    }

    const capped = conversations.length > EXPORT_CONVERSATIONS || messages.length > EXPORT_MESSAGES || contacts.length > EXPORT_CONTACTS
    const exportedAt = new Date()
    const data = {
        about: "Everything Jawaf stores for this bot, exported from Boli (app.bolihq.com). Times are UTC.",
        exportedAt: exportedAt.toISOString(),
        capped,
        bot: {
            name: bot.name, slug: bot.slug, website: bot.website, businessType: bot.businessType, status: bot.status,
            tone: bot.tone, length: bot.length, instructions: bot.instructions, greeting: bot.greeting,
            suggestedQuestions: bot.suggestedQuestions, contactFields: narrowContactFields(bot.contactFields),
            showSources: bot.showSources, trainingOptIn: bot.trainingOptIn, createdAt: bot.createdAt.toISOString(),
        },
        facts: facts.map((f) => ({ key: f.key, title: f.title, text: f.text, table: f.table ?? null, approved: f.approved, updatedAt: f.updatedAt.toISOString() })),
        qa: qa.map((q) => ({ question: q.question, phrasings: q.phrasings, answer: q.answer, approved: q.approved, createdAt: q.createdAt.toISOString() })),
        notes: notes.map((n) => ({ kind: n.kind, title: n.title, text: n.text, table: n.table ?? null, updatedAt: n.updatedAt.toISOString() })),
        pages: pages.map((p) => ({
            url: p.url, title: p.title, file: p.sourceKind === "file" ? p.fileName : null, included: p.status === "included",
            readStatus: p.readStatus, characters: p.chars, lastReadAt: isoOrNull(p.lastReadAt),
        })),
        files: files.map((f) => ({ name: f.fileName, sizeBytes: f.fileSize, type: f.mimeType, pages: f.filePages, status: f.status, addedAt: f.createdAt.toISOString() })),
        conversations: convs.map((c) => ({
            id: c.id, channel: c.channel, pageUrl: c.pageUrl, script: c.script, contactLeft: c.contactCaptured,
            startedAt: c.startedAt.toISOString(), lastAt: c.lastAt.toISOString(), handledAt: isoOrNull(c.handledAt),
            messages: (perConv.get(c.id) ?? []).map((m) => ({
                role: m.role, text: m.text, status: m.status, script: m.script, rating: m.rating, ratingReason: m.ratingReason, at: m.createdAt.toISOString(),
            })),
        })),
        contacts: contacts.slice(0, EXPORT_CONTACTS).map((k) => ({
            fields: k.fields, status: k.status, notes: k.notes, followUpOn: k.followUpAt ? nepalDay(k.followUpAt) : null,
            summary: k.summary, intent: k.intent, channel: k.channel, conversationId: k.conversationId, createdAt: k.createdAt.toISOString(),
        })),
    }
    return { filename: `${bot.slug}-jawaf-${nepalDay(exportedAt)}.json`, json: JSON.stringify(data, null, 2), capped }
}

/**
 * Delete every conversation (messages cascade) and contact of the bot; the bot, its knowledge and its settings stay.
 * One batch (one round trip): contacts first, then conversations.
 */
export async function deleteBotConversations(bot: BotRow): Promise<JawafDeleteResult> {
    const [contacts, conversations] = await db.batch([
        db.delete(jawafContact).where(and(eq(jawafContact.botId, bot.id), eq(jawafContact.workspaceId, bot.workspaceId))).returning({ id: jawafContact.id }),
        db.delete(jawafConversation).where(and(eq(jawafConversation.botId, bot.id), eq(jawafConversation.workspaceId, bot.workspaceId))).returning({ id: jawafConversation.id }),
    ])
    return { conversations: conversations.length, contacts: contacts.length }
}

/**
 * Delete the bot row (everything under it cascades: pages, vectors, facts, Q&A, notes, jobs, conversations, contacts),
 * then its uploaded files in R2. A file R2 failed to delete is counted, not thrown: the database delete already
 * happened and the key is no longer reachable from the app.
 */
export async function deleteBotEverything(bot: BotRow): Promise<{ files: number; filesFailed: number }> {
    const files = await db.select({ key: jawafSource.fileKey }).from(jawafSource)
        .where(and(eq(jawafSource.botId, bot.id), eq(jawafSource.workspaceId, bot.workspaceId), isNotNull(jawafSource.fileKey)))
    await db.delete(jawafBot).where(and(eq(jawafBot.id, bot.id), eq(jawafBot.workspaceId, bot.workspaceId)))
    const keys = [...new Set(files.flatMap((f) => (f.key ? [f.key] : [])))]
    if (!keys.length || !isStorageConfigured()) return { files: keys.length, filesFailed: 0 }
    const results = await Promise.allSettled(keys.map((k) => deleteFile(k)))
    const filesFailed = results.filter((r) => r.status === "rejected").length
    if (filesFailed) console.error(`[jawaf] ${filesFailed} of ${keys.length} files of a deleted bot could not be removed from storage`)
    return { files: keys.length, filesFailed }
}
