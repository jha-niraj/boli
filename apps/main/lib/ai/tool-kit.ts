import 'server-only'
import type { JSONValue } from '@repo/ai'
import { canUseProduct } from '@repo/boli/workspace-access'
import { AppError } from '@repo/errors'
import type { CurrentWorkspace } from '@/lib/workspace'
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
 *   `problem`  a refusal in plain words - an answer for the model, not an outage.
 */

export interface ToolContext {
    userId: string
    workspace: CurrentWorkspace
    /** The Jawaf bots the person can use in this workspace (empty without Jawaf access). */
    bots: KuraBotOption[]
    /** The chat's chosen bot (the composer chip), or null for Normal. */
    bot: KuraBotOption | null
}

/** What the tools decided this turn that the route must act on after the stream. */
export interface ToolTurnState {
    /** A card was put on screen: the turn ends after this step. */
    cardShown: boolean
    /** The only bot was used silently (`choose_bot` or a read with no bot chosen): the chip must follow. */
    autoBot: KuraBotOption | null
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
