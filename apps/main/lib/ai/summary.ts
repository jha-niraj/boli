import 'server-only'
import { boliProviderOptions, generateText, getBoliChatModel, type ModelMessage } from '@repo/ai'
import type { KuraConversationSummary, KuraSummaryLine } from '@repo/db/schema'
import type { KuraPart } from './protocol'

/**
 * KURA'S RUNNING CONVERSATION SUMMARY (plan/main/kura/kura-tools.md task 17), ported from gurukulhq Saathi
 * (apps/main/lib/ai/saathi/conversation-summary.ts) for a 4B model with 16k of context.
 *
 * A request carries this summary plus only the LAST THREE exchanges word for word (follow-ups like "yes" and "row 2"
 * need the exact recent turns; older ones become lines). The summary goes in the turn's LATE context message, never the
 * frozen start, so tools -> system stay byte-identical on every turn (AGENTS.md section 12).
 *
 * Lines come from places that cost no extra model call:
 *   - the tools: each step's `_summary` ("Showed 4 bookings, tomorrow (Gurukul HQ)"), or one read off its card or list;
 *   - a pressed card: how it ended, in the server's words ("Done: Added the fact to Hours");
 *   - the model: an optional hidden `<kura-note>` at the very end of its reply, for a choice or preference no tool
 *     recorded. Cut out of the stream and the stored text by `NoteFilter` / `stripNotes`.
 * A turn that produced none of these gets one "Asked: ..." line so a plain question is not lost.
 * Past MAX_LINES the oldest half folds into `earlier` with one short boli-chat call (metered by the route as Kura usage).
 */

export type { KuraConversationSummary, KuraSummaryLine }

export const KEEP_EXCHANGES = 3
export const MAX_LINES = 40
export const NOTE_OPEN = '<kura-note>'
export const NOTE_CLOSE = '</kura-note>'

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const clip = (s: string, n: number): string => {
    const t = s.replace(/\s+/g, ' ').trim()
    return t.length > n ? `${t.slice(0, n - 3).trimEnd()}...` : t
}

// ─── The hidden note ──────────────────────────────────────────────────────────

/** The longest end of `s` that is the start of `tag` (a tag arriving in pieces across stream chunks). */
function partialTail(s: string, tag: string): number {
    for (let k = Math.min(s.length, tag.length - 1); k > 0; k--) {
        if (tag.startsWith(s.slice(s.length - k))) return k
    }
    return 0
}

/**
 * Cuts `<kura-note>...</kura-note>` out of streamed text. A tag split across two deltas is held back until it can be
 * told apart from ordinary text; an unclosed note at the end stays hidden.
 */
export class NoteFilter {
    private pending = ''
    private inNote = false
    note = ''

    /** Feed one streamed delta; returns the part that may be shown. */
    push(delta: string): string {
        let buf = this.pending + delta
        this.pending = ''
        let out = ''
        for (;;) {
            if (!this.inNote) {
                const i = buf.indexOf(NOTE_OPEN)
                if (i >= 0) { out += buf.slice(0, i); buf = buf.slice(i + NOTE_OPEN.length); this.inNote = true; continue }
                const k = partialTail(buf, NOTE_OPEN)
                out += buf.slice(0, buf.length - k)
                this.pending = buf.slice(buf.length - k)
                return out
            }
            const j = buf.indexOf(NOTE_CLOSE)
            if (j >= 0) { this.note += ` ${buf.slice(0, j)}`; buf = buf.slice(j + NOTE_CLOSE.length); this.inNote = false; continue }
            const k = partialTail(buf, NOTE_CLOSE)
            this.note += buf.slice(0, buf.length - k)
            this.pending = buf.slice(buf.length - k)
            return out
        }
    }

    /** The stream ended: release held-back text (an unclosed note stays hidden). */
    end(): string {
        const rest = this.inNote ? '' : this.pending
        if (this.inNote) this.note += this.pending
        this.pending = ''
        this.note = this.note.replace(/\s+/g, ' ').trim()
        return rest
    }
}

/** A finished text without its notes (closed or left open at the end). */
export function cutNote(text: string): string {
    if (!text.includes(NOTE_OPEN)) return text
    const closed = text.split(NOTE_OPEN).map((piece, i) => {
        if (i === 0) return piece
        const j = piece.indexOf(NOTE_CLOSE)
        return j >= 0 ? piece.slice(j + NOTE_CLOSE.length) : ''
    }).join('')
    return closed.trimEnd()
}

/** The stored provider messages without notes, so a replayed reply never shows the model a note. */
export function stripNotes(messages: ModelMessage[]): ModelMessage[] {
    return messages.map((m): ModelMessage => {
        if (m.role !== 'assistant') return m
        if (typeof m.content === 'string') return { ...m, content: cutNote(m.content) }
        return { ...m, content: m.content.map((p) => (p.type === 'text' ? { ...p, text: cutNote(p.text) } : p)) }
    })
}

// ─── Lines ────────────────────────────────────────────────────────────────────

/**
 * One tool step as a line: its own `_summary`, else one read off its card or its list. Problems and empty steps say
 * nothing (the turn's "Asked: ..." covers them).
 */
export function stepSummary(output: unknown): string | null {
    if (!isObj(output)) return null
    if (typeof output._summary === 'string') return clip(output._summary, 160) || null
    const card = output._card
    if (isObj(card) && typeof card.title === 'string') return clip(`Proposed: ${card.title}`, 160)
    const records = output._records
    if (isObj(records) && typeof records.title === 'string' && Array.isArray(records.rows) && records.rows.length) {
        const n = typeof records.total === 'number' ? records.total : records.rows.length
        return clip(`Showed ${n}: ${records.title}`, 160)
    }
    return null
}

/** What a stored assistant message did, as lines (for a chat that has no summary yet). */
export function linesFromParts(parts: KuraPart[]): string[] {
    const out: string[] = []
    for (const p of parts) {
        if (p.type === 'outcome') out.push(`${p.outcome.ok ? 'Done' : 'Not done'}: ${p.outcome.text}`)
        else if (p.type === 'card') out.push(`Proposed: ${p.card.title}${p.state === 'open' ? '' : ` (${p.state})`}`)
        else if (p.type === 'records' && p.records.rows.some((r) => r.ref)) out.push(`Showed ${p.records.total ?? p.records.rows.length}: ${p.records.title}`)
    }
    return out.map((t) => clip(t, 160))
}

export function asSummary(v: unknown): KuraConversationSummary | null {
    if (!isObj(v) || !Array.isArray(v.lines)) return null
    const lines: KuraSummaryLine[] = v.lines.flatMap((l): KuraSummaryLine[] => {
        if (!isObj(l) || typeof l.text !== 'string' || typeof l.at !== 'string') return []
        const source = l.source === 'note' || l.source === 'asked' ? l.source : 'tool'
        return [{ at: l.at, text: l.text, source }]
    })
    return {
        lines,
        ...(typeof v.earlier === 'string' && v.earlier ? { earlier: v.earlier } : {}),
        turns: typeof v.turns === 'number' && Number.isFinite(v.turns) ? v.turns : 0,
    }
}

/** The summary after one more turn. `asked` is what the person typed (or the button they pressed). */
export function addTurn(prev: KuraConversationSummary | null, turn: { at: Date; asked: string; steps: string[]; note?: string | null }): KuraConversationSummary {
    const at = turn.at.toISOString()
    const lines = [...(prev?.lines ?? [])]
    const steps = turn.steps.map((t) => clip(t, 160)).filter(Boolean)
    for (const text of steps) lines.push({ at, text, source: 'tool' })
    const note = turn.note ? clip(turn.note, 200) : ''
    if (note) lines.push({ at, text: note, source: 'note' })
    if (!steps.length && !note && turn.asked.trim()) lines.push({ at, text: `Asked: ${clip(turn.asked, 120)}`, source: 'asked' })
    return { lines, ...(prev?.earlier ? { earlier: prev.earlier } : {}), turns: (prev?.turns ?? 0) + 1 }
}

/**
 * A summary for a chat that was started before summaries existed, built ONCE from its stored rows (the route saves it
 * with the turn). Lines come from each reply's lists, cards and outcomes; "Asked: ..." otherwise. Only the newest
 * MAX_LINES are kept; anything older is named in `earlier` (the next merge folds it properly).
 */
export function summaryFromRows(rows: { role: string; content: string; display: string | null; parts: unknown; createdAt: Date }[], partsOf: (v: unknown) => KuraPart[]): KuraConversationSummary {
    let sum: KuraConversationSummary = { lines: [], turns: 0 }
    for (let i = 0; i < rows.length; i++) {
        const r = rows[i]!
        if (r.role !== 'user') continue
        const reply = rows[i + 1]?.role === 'assistant' ? rows[i + 1]! : null
        sum = addTurn(sum, {
            at: r.createdAt,
            asked: r.display ?? (r.content.startsWith('[') ? '' : r.content),
            steps: reply ? linesFromParts(partsOf(reply.parts)) : [],
        })
    }
    const over = sum.lines.length - MAX_LINES
    if (over > 0) sum = { ...sum, lines: sum.lines.slice(over), earlier: `This chat began with ${over} more steps that are no longer listed.` }
    return sum
}

/**
 * The block for the turn's late context: what happened BEFORE the exchanges that are sent word for word (`keptFrom` is
 * the first kept user message's time; null = none kept, so every line). Empty when there is nothing older.
 */
export function summaryBlock(sum: KuraConversationSummary | null, keptFrom: Date | null): { text: string; lines: number } {
    if (!sum) return { text: '', lines: 0 }
    const cut = keptFrom?.getTime() ?? Infinity
    const older = sum.lines.filter((l) => Date.parse(l.at) < cut)
    if (!older.length && !sum.earlier) return { text: '', lines: 0 }
    const body = [
        ...(sum.earlier ? [`Earlier: ${sum.earlier}`] : []),
        ...older.map((l) => `- ${l.text}`),
    ].join('\n')
    return {
        text: `Earlier in this chat (older messages are not shown word for word; oldest first):\n${body}`,
        lines: older.length,
    }
}

/**
 * Past MAX_LINES, fold the oldest half into `earlier` with one short boli-chat call (thinking off, low temperature).
 * Returns the usage so the route charges it as Kura usage. Awaited by the route, never left running.
 */
export async function mergeOldest(sum: KuraConversationSummary): Promise<{ summary: KuraConversationSummary; usage: { input: number; output: number } } | null> {
    if (sum.lines.length <= MAX_LINES) return null
    const cut = Math.floor(sum.lines.length / 2)
    const old = sum.lines.slice(0, cut)
    const settings = { think: false, temperature: 0.2, maxTokens: 200 }
    const { text, usage } = await generateText({
        model: getBoliChatModel(),
        maxOutputTokens: 200,
        temperature: 0.2,
        providerOptions: boliProviderOptions(settings),
        maxRetries: 0,
        abortSignal: AbortSignal.timeout(20_000),
        prompt: `Summarise what happened earlier in a person's chat with Kura, the assistant of a business in Nepal, in at most 3 short sentences in English. Keep names, numbers, dates, bots and decisions exactly. No preamble.\n\n${sum.earlier ? `Already summarised: ${sum.earlier}\n\n` : ''}Then:\n${old.map((l) => `- ${l.text}`).join('\n')}`,
    })
    const earlier = clip(cutNote(text), 600)
    if (!earlier) return null
    return {
        summary: { ...sum, earlier, lines: sum.lines.slice(cut) },
        usage: { input: usage.inputTokens ?? 0, output: usage.outputTokens ?? 0 },
    }
}
