import 'server-only'
import { tool } from '@repo/ai'
import { canUseProduct, type JawafLevel } from '@repo/boli/workspace-access'
import { JAWAF_FACT_TITLES, type JawafContactStatus, type JawafFactKey } from '@repo/boli/jawaf'
import {
    kuraBooking, kuraContact, kuraDrafts, kuraFactSections, kuraFollowUp, kuraKnowledgeItem, kuraQaByQuestion, statusWord,
    type KuraKnowledgeItem, type KuraScope,
} from '@/lib/jawaf/kura-reads'
import { botFor, isProblem, pickRow, plainly, showCard, toModelOutput, type ToolContext, type ToolTurnState } from './tool-kit'
import { nepalDate } from '@/lib/jawaf/bookings/nepal-time'
import { readDate, readTime } from '@/lib/jawaf/bookings/spoken-time'
import { KURA_TOOL_SPECS, type KuraRecordChange } from './tool-specs'
import type { KuraConfirmCard } from './protocol'

/**
 * Kura's change tools (plan/main/kura/kura-tools.md task 5). THE SAFETY RULE: these never write. Each reads the rows it
 * is about from the database (workspace AND bot), builds a confirm card showing exactly what will change, and stores
 * the exact action on it. Only a press runs it (lib/ai/actions-jawaf.ts, re-checked then).
 *
 * The model names WHAT and a ROW of the last list (never an id): `pickRow` resolves it here. Two tools on purpose: a
 * 4B model picks better from few tools with small enums than from one per change.
 */

/** At most this many things in one change (AGENTS.md section 12: more cannot be checked on a card). */
const MAX_ITEMS = 5

/** A best guess at the fact-sheet section a line belongs to; "More" when nothing fits. The card names it. */
const SECTION_HINTS: [JawafFactKey, RegExp][] = [
    ['hours', /\b(open|opens|closed?|closes|hours?|timings?|sundays?|mondays?|tuesdays?|wednesdays?|thursdays?|fridays?|saturdays?|holidays?|am|pm|baje|khulcha|khulchha|banda|bida)\b|बजे|खुल्छ|बन्द|बिदा|आइतबार|शनिबार/i],
    ['prices', /\b(rs\.?|npr|prices?|fees?|costs?|charges?|rupees?|discounts?|shulka)\b|रु\.?|शुल्क|मूल्य|दाम/i],
    ['location', /\b(address|located|location|map|parking|chowk|marga|tole)\b|ठेगाना|चोक/i],
    ['policies', /\b(policy|policies|refunds?|rules?|not allowed|must)\b|नियम|फिर्ता/i],
]
const sectionFor = (text: string): JawafFactKey => SECTION_HINTS.find(([, re]) => re.test(text))?.[0] ?? 'custom'

const CONTACT_TO: Partial<Record<KuraRecordChange, JawafContactStatus>> = { new: 'new', contacted: 'contacted', won: 'converted', lost: 'not_interested' }
const BOOKING_TO = { confirmed: 'confirmed', cancelled: 'cancelled', done: 'done', no_show: 'no_show' } as const
const isBookingTo = (to: KuraRecordChange): to is keyof typeof BOOKING_TO => to in BOOKING_TO

/** The row kinds each change applies to (`done` fits a booking or a call's follow-up: the newest such list decides). */
function kindsFor(to: KuraRecordChange): string[] {
    if (to === 'done') return ['booking', 'follow_up']
    if (to in CONTACT_TO || to === 'note') return ['contact']
    return ['booking']
}

/**
 * The day and time the person asked for in their own words ("move it to 2 pm tomorrow", "bholi diuso 2 baje"), read by
 * the booking engine's readers, for the move card to open on (task 12b). Nothing when they named neither.
 */
function wantedTime(said: string | undefined): { want?: { day?: string; minutes?: number[] } } {
    const text = said?.trim()
    if (!text) return {}
    const day = readDate(text, nepalDate(new Date())) ?? undefined
    const time = readTime(text)
    const minutes = time?.kind === 'at' ? time.minutes : undefined
    return day || minutes ? { want: { ...(day ? { day } : {}), ...(minutes ? { minutes } : {}) } } : {}
}

const itemLabel = (i: KuraKnowledgeItem) => (i.kind === 'fact' ? 'Fact' : 'Q&A')
const WAIT = 'Stop here and wait: the person presses the card (or says yes).'

export function jawafChangeTools(ctx: ToolContext, state: ToolTurnState) {
    /** The bot and its scope, with the person's Jawaf level checked for this kind of change. */
    const scopeAt = (level: JawafLevel): (KuraScope & { botName: string }) | { problem: string } => {
        const bot = botFor(ctx, state)
        if (isProblem(bot)) return bot
        if (!canUseProduct(ctx.workspace, 'jawaf', level)) {
            return { problem: `This person's Jawaf access does not allow this change in ${ctx.workspace.name}. The workspace owner can change it under Members.` }
        }
        return { workspaceId: ctx.workspace.id, botId: bot.id, botName: bot.name }
    }
    const card = (c: Omit<KuraConfirmCard, 'id' | 'kind'>, say: string) => showCard(state, { kind: 'confirm', ...c }, `${say} ${WAIT}`)

    return {
        change_knowledge: tool({
            ...KURA_TOOL_SPECS.change_knowledge,
            toModelOutput,
            execute: ({ what, row, question, text }) => plainly(async () => {
                const s = scopeAt('edit')
                if (isProblem(s)) return s
                const words = text?.trim() ?? ''
                const q = question?.trim() ?? ''

                if (what === 'add_fact') {
                    if (!words) return { problem: 'No fact was given. Ask the person for the exact words.' }
                    const key = sectionFor(words)
                    const section = (await kuraFactSections(s)).find((f) => f.key === key) ?? null
                    const title = section?.title ?? JAWAF_FACT_TITLES[key]
                    return card({
                        title: `Add a fact to ${s.botName}`,
                        facts: [{ label: 'Section', value: title }, { label: 'Adds', value: words }],
                        summary: !section
                            ? 'A new section on the fact sheet. Visitors get it at once.'
                            : section.approved
                                ? 'Added to the end of this section. Visitors get it at once.'
                                : 'This section is still a draft: the line waits for your review with it.',
                        confirmLabel: 'Add fact',
                        action: { name: 'knowledge.add_fact', input: { botId: s.botId, key, sectionId: section?.id ?? null, text: words } },
                    }, 'A card to add the fact is on the screen.')
                }

                if (what === 'add_qa') {
                    if (!q || !words) return { problem: 'A question and its answer are both needed. Ask for the missing one.' }
                    return card({
                        title: `Add a question to ${s.botName}`,
                        facts: [{ label: 'Question', value: q }, { label: 'Answer', value: words }],
                        summary: 'Visitors who ask this get this answer at once.',
                        confirmLabel: 'Add question',
                        action: { name: 'knowledge.add_qa', input: { botId: s.botId, question: q, answer: words } },
                    }, 'A card to add the question is on the screen.')
                }

                if (what === 'edit_answer') {
                    if (!words) return { problem: 'No new answer was given. Ask the person for it.' }
                    let item: KuraKnowledgeItem | null = null
                    if (row !== undefined || !q) {
                        const ref = pickRow(ctx, state, ['qa'], row, { noun: 'questions', tool: 'knowledge with kind qa' })
                        if (isProblem(ref)) return ref
                        item = await kuraKnowledgeItem(s, 'qa', ref.id)
                    } else {
                        const found = await kuraQaByQuestion(s, q)
                        if (found.length > 1) return { problem: `${found.length} questions match "${q}". Call knowledge with kind qa and use the row number.` }
                        item = found[0] ?? null
                    }
                    if (!item) return { problem: 'That question is not in this bot\'s knowledge.' }
                    return card({
                        title: 'Change an answer',
                        facts: [{ label: 'Question', value: item.title }, { label: 'Now', value: item.text }, { label: 'Becomes', value: words }],
                        summary: item.approved ? 'Visitors get the new answer at once.' : 'This question is still a draft: it stays one.',
                        confirmLabel: 'Change answer',
                        action: { name: 'knowledge.edit_answer', input: { botId: s.botId, qaId: item.id, answer: words } },
                    }, 'A card to change the answer is on the screen.')
                }

                // approve / discard: one row of the last list, or the first drafts waiting (never more than five).
                let picked: KuraKnowledgeItem[]
                let more = 0
                if (row !== undefined) {
                    const ref = pickRow(ctx, state, ['fact', 'qa'], row, { noun: 'drafts', tool: 'knowledge with kind draft' })
                    if (isProblem(ref)) return ref
                    const item = await kuraKnowledgeItem(s, ref.kind === 'qa' ? 'qa' : 'fact', ref.id)
                    if (!item) return { problem: 'That draft is gone.' }
                    if (item.approved) return { problem: `Row ${row} is already approved, not a draft.` }
                    picked = [item]
                } else {
                    const drafts = await kuraDrafts(s, MAX_ITEMS)
                    if (!drafts.rows.length) return { bot: s.botName, drafts: 0, note: 'Nothing is waiting for review.', _summary: `No drafts waiting for review (${s.botName})` }
                    picked = drafts.rows
                    more = Math.max(0, drafts.total - drafts.rows.length)
                }
                const approve = what === 'approve'
                const n = picked.length
                return card({
                    title: `${approve ? 'Approve' : 'Discard'} ${n === 1 ? 'a draft' : `${n} drafts`}`,
                    facts: picked.map((i) => ({ label: itemLabel(i), value: i.title })),
                    summary: [
                        approve ? 'Visitors get these at once.' : 'Jawaf will not use these. You can write them yourself later.',
                        more ? `${more} more wait after these: ask again for the next ${Math.min(more, MAX_ITEMS)}.` : '',
                    ].filter(Boolean).join(' '),
                    confirmLabel: approve ? (n === 1 ? 'Approve' : `Approve ${n}`) : (n === 1 ? 'Discard' : `Discard ${n}`),
                    danger: !approve,
                    action: { name: approve ? 'knowledge.approve' : 'knowledge.discard', input: { botId: s.botId, items: picked.map((i) => ({ kind: i.kind, id: i.id })) } },
                }, `A card to ${what} ${n === 1 ? 'the draft' : `${n} drafts`} is on the screen.${more ? ` ${more} more wait after these.` : ''}`)
            }),
        }),

        change_record: tool({
            ...KURA_TOOL_SPECS.change_record,
            toModelOutput,
            execute: ({ row, to, text }) => plainly(async () => {
                const s = scopeAt('answer')
                if (isProblem(s)) return s
                const ref = pickRow(ctx, state, kindsFor(to), row, {
                    noun: to === 'done' ? 'bookings or follow-ups' : kindsFor(to)[0] === 'contact' ? 'contacts' : 'bookings',
                    tool: to === 'done' ? 'bookings (or conversations with show follow_ups)' : kindsFor(to)[0] === 'contact' ? 'contacts' : 'bookings',
                })
                if (isProblem(ref)) return ref

                if (ref.kind === 'contact') {
                    const c = await kuraContact(s, ref.id)
                    if (!c) return { problem: 'That contact is gone.' }
                    const who = c.name || c.phone || 'This contact'
                    if (to === 'note') {
                        const note = text?.trim()
                        if (!note) return { problem: 'No note was given. Ask the person what to write.' }
                        return card({
                            title: `Add a note to ${who}`,
                            facts: [{ label: 'Contact', value: [c.name, c.phone].filter(Boolean).join(', ') || 'No name' }, { label: 'Note', value: note }],
                            summary: 'Added under the notes already there, with today\'s date.',
                            confirmLabel: 'Add note',
                            action: { name: 'contact.note', input: { botId: s.botId, contactId: c.id, note } },
                        }, 'A card to add the note is on the screen.')
                    }
                    const status = CONTACT_TO[to]
                    if (!status) return { problem: 'Contacts take new, contacted, won, lost or a note.' }
                    if (c.status === status) return { problem: `${who} is already ${statusWord(status)}.` }
                    return card({
                        title: `Mark ${who} ${statusWord(status)}`,
                        facts: [{ label: 'Contact', value: [c.name, c.phone].filter(Boolean).join(', ') || 'No name' }, { label: 'Status', value: `${statusWord(c.status)} -> ${statusWord(status)}` }],
                        confirmLabel: `Mark ${statusWord(status)}`,
                        action: { name: 'contact.status', input: { botId: s.botId, contactId: c.id, status } },
                    }, 'A card to change the contact is on the screen.')
                }

                if (ref.kind === 'follow_up') {
                    const f = await kuraFollowUp(s, ref.id)
                    if (!f) return { problem: 'That follow-up is gone.' }
                    if (f.done) return { problem: 'That follow-up is already done.' }
                    return card({
                        title: 'Mark a follow-up done',
                        facts: [{ label: 'Follow-up', value: f.text }],
                        confirmLabel: 'Mark done',
                        action: { name: 'follow_up.done', input: { botId: s.botId, followUpId: f.id } },
                    }, 'A card to mark the follow-up done is on the screen.')
                }

                const b = await kuraBooking(s, ref.id)
                if (!b) return { problem: 'That booking is gone.' }
                const facts = [
                    { label: 'Booking', value: [b.name, b.phone].filter(Boolean).join(', ') || 'No name' },
                    ...(b.service ? [{ label: 'Service', value: b.service }] : []),
                    { label: 'When', value: b.when },
                ]
                if (to === 'move') {
                    if (b.status === 'cancelled') return { problem: 'That booking is cancelled; it cannot be moved.' }
                    return card({
                        title: `Move ${b.name || 'the booking'}`,
                        facts,
                        summary: 'Pick a day and one of its free times.',
                        confirmLabel: 'Move booking',
                        form: { kind: 'time', bookingId: b.id, current: b.startsAt.toISOString(), ...wantedTime(ctx.said) },
                        action: { name: 'booking.move', input: { botId: s.botId, bookingId: b.id } },
                    }, 'A card to pick the new time is on the screen.')
                }
                if (!isBookingTo(to)) return { problem: 'Bookings take confirmed, cancelled, done, no_show or move.' }
                const status = BOOKING_TO[to]
                if (b.status === status) return { problem: `That booking is already ${statusWord(status)}.` }
                return card({
                    title: `${status === 'cancelled' ? 'Cancel' : 'Mark'} ${b.name || 'the booking'}${status === 'cancelled' ? '\'s booking' : ` ${statusWord(status)}`}`,
                    facts: [...facts, { label: 'Status', value: `${statusWord(b.status)} -> ${statusWord(status)}` }],
                    confirmLabel: status === 'cancelled' ? 'Cancel booking' : status === 'confirmed' ? 'Confirm booking' : `Mark ${statusWord(status)}`,
                    cancelLabel: status === 'cancelled' ? 'Keep it' : undefined,
                    danger: status === 'cancelled',
                    action: { name: 'booking.status', input: { botId: s.botId, bookingId: b.id, status } },
                }, 'A card to change the booking is on the screen.')
            }),
        }),
    }
}
