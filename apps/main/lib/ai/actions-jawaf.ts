import 'server-only'
import { z } from 'zod'
import { AppError } from '@repo/errors'
import { canUseProduct, type JawafLevel } from '@repo/boli/workspace-access'
import { JAWAF_CONTACT_STATUSES, JAWAF_FACT_KEYS, JAWAF_FACT_TITLES } from '@repo/boli/jawaf'
import { ROUTES } from '@/lib/navigation'
import { loadBot, type BotRow } from '@/lib/jawaf/bots'
import { approveFacts, approveQa, deleteFact, deleteQa, listFacts, listQa, saveFact, saveQa } from '@/lib/jawaf/knowledge'
import { botContact, updateBotContact } from '@/lib/jawaf/inbox'
import { setFollowUpDone } from '@/lib/jawaf/voice/call-detail'
import { kuraFollowUp, kuraKnowledgeItem, statusWord } from '@/lib/jawaf/kura-reads'
import type { ActionContext, ActionHandler } from './actions'
import { moveBooking, setBookingStatus } from './actions-bookings'
import { nepalSlot } from './cards'

/**
 * The Jawaf changes Kura can make after a yes (plan/main/kura/kura-tools.md task 5). Each one:
 * - narrows its stored input (built by lib/ai/tools-change.ts from the database, never by the model);
 * - re-checks access NOW (the person's Jawaf level in the current workspace, then `loadBot(workspace, bot)`);
 * - re-reads what it changes and runs the SAME lib function the Jawaf screen uses (knowledge.ts, inbox.ts,
 *   voice/call-detail.ts, the bookings adapter), so the rules live in one place;
 * - returns the outcome line in the server's words. At most five things per change.
 */

/** Knowledge is the Knowledge page's level; contacts, follow-ups and bookings the Conversations page's. */
async function botAt(ctx: ActionContext, botId: string, level: JawafLevel): Promise<BotRow> {
    if (!canUseProduct(ctx.workspace, 'jawaf', level)) {
        throw new AppError('forbidden', `Your Jawaf access in ${ctx.workspace.name} does not allow this change. The workspace owner can change it under Members.`)
    }
    return loadBot(ctx.workspace.id, botId)
}

const id = z.string().min(1).max(100)
const items = z.array(z.object({ kind: z.enum(['fact', 'qa']), id })).min(1).max(5)

function parse<T extends z.ZodType>(schema: T, input: Record<string, unknown>): z.infer<T> {
    const r = schema.safeParse(input)
    if (!r.success) throw new AppError('validation', 'This card is from an older version of Kura. Ask for it again.')
    return r.data
}

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
const knowledgeLink = { label: 'Open Knowledge', href: ROUTES.jawafKnowledge }
const contactLink = (contactId: string) => ({ label: 'Open contact', href: `${ROUTES.jawafContacts}?c=${encodeURIComponent(contactId)}` })
const bookingsLink = { label: 'Open Bookings', href: ROUTES.jawafBookings }

const NEPAL_DAY = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' })

export const JAWAF_ACTIONS: Record<string, ActionHandler> = {
    /** A line added to a fact section (the one the card named), or a new section when the bot has none of that kind. */
    'knowledge.add_fact': async (ctx, input) => {
        const a = parse(z.object({ botId: id, key: z.enum(JAWAF_FACT_KEYS), sectionId: id.nullable(), text: z.string().min(1).max(1000) }), input)
        const bot = await botAt(ctx, a.botId, 'edit')
        const line = `<p>${esc(a.text)}</p>`
        if (a.sectionId) {
            const section = (await listFacts(bot.id)).find((f) => f.id === a.sectionId)
            if (!section) throw new AppError('notfound', 'That section is gone from the fact sheet. Ask again.')
            // The section keeps its review state: a draft stays a draft (the card said so).
            await saveFact(bot, { id: section.id, key: section.key, title: section.title, html: `${section.html}${line}`, table: section.table, approved: section.approved })
            return { text: `Added to ${section.title}${section.approved ? '' : ' (still waiting for your review)'}`, link: knowledgeLink }
        }
        const title = JAWAF_FACT_TITLES[a.key]
        // As the Knowledge page saves a section: approved, live for visitors at once.
        await saveFact(bot, { key: a.key, title, html: line, table: null, approved: true })
        return { text: `Added the section ${title} to ${bot.name}`, link: knowledgeLink }
    },

    'knowledge.add_qa': async (ctx, input) => {
        const a = parse(z.object({ botId: id, question: z.string().min(2).max(500), answer: z.string().min(1).max(2000) }), input)
        const bot = await botAt(ctx, a.botId, 'edit')
        // As the Q&A sheet saves one: approved, from the owner.
        await saveQa(bot, { question: a.question, phrasings: [], answer: a.answer, approved: true, source: 'owner', userId: ctx.userId })
        return { text: `Added the question "${a.question.slice(0, 80)}" to ${bot.name}`, link: knowledgeLink }
    },

    'knowledge.edit_answer': async (ctx, input) => {
        const a = parse(z.object({ botId: id, qaId: id, answer: z.string().min(1).max(2000) }), input)
        const bot = await botAt(ctx, a.botId, 'edit')
        const full = (await listQa(bot.id)).find((q) => q.id === a.qaId)
        if (!full) throw new AppError('notfound', 'That question is gone. Ask again.')
        await saveQa(bot, { id: full.id, question: full.question, phrasings: full.phrasings, answer: a.answer, approved: full.approved, userId: ctx.userId })
        return { text: `Changed the answer to "${full.question.slice(0, 80)}"`, link: knowledgeLink }
    },

    /** Approve the drafts the card listed (never "all": the ids are on the card). */
    'knowledge.approve': async (ctx, input) => {
        const a = parse(z.object({ botId: id, items }), input)
        const bot = await botAt(ctx, a.botId, 'edit')
        const factIds = a.items.filter((i) => i.kind === 'fact').map((i) => i.id)
        const qaIds = a.items.filter((i) => i.kind === 'qa').map((i) => i.id)
        // An empty id list means "every draft" to these functions: only call them with ids.
        const n = (factIds.length ? await approveFacts(bot, factIds) : 0) + (qaIds.length ? await approveQa(bot, qaIds) : 0)
        if (!n) throw new AppError('conflict', 'Those were already approved or are gone.')
        return { text: n === 1 ? 'Approved 1 draft - visitors get it now' : `Approved ${n} drafts - visitors get them now`, link: knowledgeLink }
    },

    /** Discard drafts the card listed - only while they are still drafts (an approved one is deleted on the Knowledge page). */
    'knowledge.discard': async (ctx, input) => {
        const a = parse(z.object({ botId: id, items }), input)
        const bot = await botAt(ctx, a.botId, 'edit')
        const scope = { workspaceId: ctx.workspace.id, botId: bot.id }
        let n = 0
        for (const item of a.items) {
            const now = await kuraKnowledgeItem(scope, item.kind, item.id)
            if (!now || now.approved) continue
            if (item.kind === 'fact') await deleteFact(bot, item.id)
            else await deleteQa(bot, item.id)
            n += 1
        }
        if (!n) throw new AppError('conflict', 'Nothing was discarded: those drafts were approved or are gone.')
        return { text: n === 1 ? 'Discarded 1 draft' : `Discarded ${n} drafts`, link: knowledgeLink }
    },

    'contact.status': async (ctx, input) => {
        const a = parse(z.object({ botId: id, contactId: id, status: z.enum(JAWAF_CONTACT_STATUSES) }), input)
        const bot = await botAt(ctx, a.botId, 'answer')
        const { after } = await updateBotContact(bot, a.contactId, { status: a.status })
        return { text: `${after.name ?? after.phone ?? 'The contact'} is now ${statusWord(a.status)}`, link: contactLink(a.contactId) }
    },

    /** A dated line added to the contact's notes (re-read now, so a note written since is kept). */
    'contact.note': async (ctx, input) => {
        const a = parse(z.object({ botId: id, contactId: id, note: z.string().min(1).max(500) }), input)
        const bot = await botAt(ctx, a.botId, 'answer')
        const before = await botContact(bot, a.contactId)
        const line = `${NEPAL_DAY.format(new Date())}: ${a.note}`
        const notes = before.notes?.trim() ? `${before.notes.trim()}\n${line}` : line
        if (notes.length > 5000) throw new AppError('validation', 'The notes would pass 5,000 characters. Shorten them on the Contacts page first.')
        await updateBotContact(bot, a.contactId, { notes })
        return { text: `Note added to ${before.name ?? before.phone ?? 'the contact'}`, link: contactLink(a.contactId) }
    },

    'follow_up.done': async (ctx, input) => {
        const a = parse(z.object({ botId: id, followUpId: id }), input)
        const bot = await botAt(ctx, a.botId, 'answer')
        const now = await kuraFollowUp({ workspaceId: ctx.workspace.id, botId: bot.id }, a.followUpId)
        if (!now) throw new AppError('notfound', 'That follow-up is gone.')
        if (now.done) return { text: 'That follow-up was already done' }
        await setFollowUpDone(bot, a.followUpId, true, ctx.userId)
        return { text: `Follow-up done: ${now.text.slice(0, 80)}`, link: { label: 'Open Conversations', href: ROUTES.jawafConversations } }
    },

    'booking.status': async (ctx, input) => {
        const a = parse(z.object({ botId: id, bookingId: id, status: z.enum(['confirmed', 'cancelled', 'done', 'no_show']) }), input)
        const bot = await botAt(ctx, a.botId, 'answer')
        const r = await setBookingStatus({ workspaceId: ctx.workspace.id, botId: bot.id, bookingId: a.bookingId, status: a.status, actor: { userId: ctx.userId, via: 'kura' } })
        if (!r.ok) throw new AppError('conflict', r.message)
        return { text: `The booking is now ${statusWord(a.status)}`, link: bookingsLink }
    },

    /** `choice` is the ISO start the person picked on the card's time form (format and range checked by the route). */
    'booking.move': async (ctx, input, choice) => {
        const a = parse(z.object({ botId: id, bookingId: id }), input)
        const startsAt = choice ? new Date(choice) : null
        if (!startsAt || !Number.isFinite(startsAt.getTime())) throw new AppError('validation', 'Pick a new time on the card.')
        const bot = await botAt(ctx, a.botId, 'answer')
        const r = await moveBooking({ workspaceId: ctx.workspace.id, botId: bot.id, bookingId: a.bookingId, startsAt, actor: { userId: ctx.userId, via: 'kura' } })
        if (!r.ok) throw new AppError('conflict', r.message)
        return { text: `The booking moved to ${nepalSlot(startsAt)}`, link: bookingsLink }
    },
}
