import 'server-only'
import type { JSONValue } from '@repo/ai'
import { canUseProduct } from '@repo/boli/workspace-access'
import { AppError } from '@repo/errors'
import type { CurrentWorkspace } from '@/lib/workspace'
import type { KuraConfirmCard, KuraPart, KuraQuestionCard, KuraRecords, KuraRef } from './protocol'
import type { KuraBotOption } from './types'

/**
 * What every Kura tool shares: who is asking (from the session, never from the model), the turn's state, the Jawaf
 * gate, the chosen bot, and how output reaches the model. Tool groups: lib/ai/tools.ts (bots), tools-jawaf.ts (reads),
 * tools-web.ts (the web).
 *
 * Tool output conventions (read by lib/ai/turn.ts; keys starting with `_` are for the screen and never sent to the model):
 *   `_records` rows to list under the reply;
 *   `_sources` web pages the answer used ({ title, url }), listed once under the reply at the end of the turn;
 *   `_card`    a confirm or question card (its id becomes the tool call id); the turn ends after it;
 *   `_outage`  the service behind the tool is down or not set up: a one-line notice, and the tool is dropped for this turn.
 *   `_summary` one short line on what this step did ("Showed 4 bookings, tomorrow (Gurukul HQ)"), for the chat's running
 *              summary (lib/ai/summary.ts, task 17). Never sent to the model (it costs tokens and the model has the data).
 *              Left out, the summary reads one off the card or the list (`stepSummary`).
 *   `problem`  a refusal in plain words - an answer for the model, not an outage.
 *
 * ROWS, NOT IDS (plan task 3b): a list reaches the model with row numbers (`n`, 1..n) and never an id - a 4B model
 * repeats ids into its answer. The ids stay in the records part on screen; a tool that takes `row` resolves it here on
 * the server against the newest list of the right kind (this turn's lists first, then the chat's saved records parts).
 */

/** The refs of one list on screen, in row order (null = a row that stands for nothing, e.g. a web source). */
export type ListRefs = (KuraRef | null)[]

export interface ToolContext {
    userId: string
    workspace: CurrentWorkspace
    /** The Jawaf bots the person can use in this workspace (empty without Jawaf access). */
    bots: KuraBotOption[]
    /** The chat's chosen bot (the composer chip), or null for Normal. */
    bot: KuraBotOption | null
    /** The record lists shown earlier in this chat, oldest first (from the saved records parts; see `listsFromParts`). */
    lists: ListRefs[]
    /** What the person typed this turn (for a card that pre-fills from their words, e.g. the time on a move card). */
    said?: string
}

/** What the tools decided this turn that the route must act on after the stream. */
export interface ToolTurnState {
    /** A card was put on screen: the turn ends after this step. */
    cardShown: boolean
    /** The only bot was used silently (`choose_bot` or a read with no bot chosen): the chip must follow. */
    autoBot: KuraBotOption | null
    /** Lists shown THIS turn, oldest first (a list then a row of it can happen in one turn). */
    lists: ListRefs[]
}

export function newTurnState(): ToolTurnState {
    return { cardShown: false, autoBot: null, lists: [] }
}

/** The lists with refs in saved assistant parts, oldest first; only the last few matter. */
export function listsFromParts(parts: KuraPart[]): ListRefs[] {
    return parts.flatMap((p) => (p.type === 'records' && p.records.rows.some((r) => r.ref) ? [p.records.rows.map((r) => r.ref ?? null)] : [])).slice(-8)
}

/** Note a list this tool put on screen (so a later `row` finds it) and return it for `_records`. */
export function remember(state: ToolTurnState, records: KuraRecords): KuraRecords {
    if (records.rows.some((r) => r.ref)) state.lists.push(records.rows.map((r) => r.ref ?? null))
    return records
}

/**
 * The row the person means: `row` of the newest list holding any of `kinds`. Without `row`, the only such row of that
 * list. Never guesses: anything else is a problem the model says plainly (or acts on).
 */
export function pickRow(ctx: ToolContext, state: ToolTurnState, kinds: readonly string[], row: number | undefined, what: { noun: string; tool: string }): KuraRef | { problem: string } {
    const all = [...ctx.lists, ...state.lists]
    for (let i = all.length - 1; i >= 0; i--) {
        const list = all[i]!
        if (!list.some((r) => r && kinds.includes(r.kind))) continue
        if (row === undefined) {
            const only = list.filter((r): r is KuraRef => !!r && kinds.includes(r.kind))
            if (only.length === 1) return only[0]!
            return { problem: `There are ${only.length} ${what.noun} in the last list. Ask the person which number; do not guess.` }
        }
        const ref = list[row - 1]
        if (!ref) return { problem: `The last list of ${what.noun} has ${list.length} rows, so there is no row ${row}. Ask which one.` }
        if (!kinds.includes(ref.kind)) return { problem: `Row ${row} of the last list is not one of the ${what.noun}. Ask which one.` }
        return ref
    }
    return { problem: `No list of ${what.noun} is on the screen yet. Call ${what.tool} first, then use its row number.` }
}

/**
 * One card a turn: two on the screen at once and a yes is ambiguous. The card's action is built by the calling tool
 * from the database, never from the model's words.
 */
export function showCard(state: ToolTurnState, c: Omit<KuraConfirmCard, 'id'> | Omit<KuraQuestionCard, 'id'>, say: string) {
    if (state.cardShown) return { problem: 'A card is already on the screen. One at a time: wait for the answer.' }
    state.cardShown = true
    // The summary line names what the card is about (its first facts), e.g. "Proposed: Add a fact to X - Section: Hours".
    const about = c.kind === 'confirm' ? c.facts.slice(0, 2).map((f) => `${f.label}: ${f.value}`).join('; ') : ''
    return { shown: say, _card: c, _summary: `Proposed: ${c.title}${about ? ` - ${about}` : ''}` }
}

/** What the screen needs (`_card`, `_records`, `_sources`) is not sent to the model: it would pay for every row twice. */
export const toModelOutput = ({ output }: { output: unknown }) => {
    const shown = typeof output === 'object' && output !== null && !Array.isArray(output)
        ? Object.fromEntries(Object.entries(output).filter(([k]) => !k.startsWith('_')))
        : output
    const value = JSON.parse(JSON.stringify(shown ?? null)) as JSONValue
    return { type: 'json' as const, value }
}

/** A refusal in plain words ("No access to Jawaf here.") is an answer for the model, not an outage. */
export async function plainly<T>(fn: () => Promise<T>): Promise<T | { problem: string }> {
    try {
        return await fn()
    } catch (err) {
        if (err instanceof AppError) return { problem: err.userMessage }
        throw err
    }
}

export function jawafGate(ctx: ToolContext): void {
    if (!canUseProduct(ctx.workspace, 'jawaf')) {
        throw new AppError('forbidden', `This person has no access to Jawaf in ${ctx.workspace.name}. The workspace owner can give it under Members.`)
    }
}

/**
 * The bot a Jawaf read works on: the chip's bot; else the only bot (used silently, the chip follows); else a problem
 * that sends the model to `choose_bot`. Never a bot id from the model's arguments.
 */
export function botFor(ctx: ToolContext, state: ToolTurnState): KuraBotOption | { problem: string } {
    jawafGate(ctx)
    if (ctx.bot) return ctx.bot
    if (state.autoBot) return state.autoBot
    if (!ctx.bots.length) return { problem: 'This workspace has no Jawaf bot yet. One is made under Jawaf.' }
    if (ctx.bots.length === 1) {
        state.autoBot = ctx.bots[0]!
        return state.autoBot
    }
    return { problem: `No bot is chosen and there are ${ctx.bots.length} bots. Call choose_bot now; do not ask in words.` }
}

export const isProblem = (v: unknown): v is { problem: string } =>
    typeof v === 'object' && v !== null && 'problem' in v && typeof v.problem === 'string'
