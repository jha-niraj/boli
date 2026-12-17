import 'server-only'
import { db, and, eq } from '@repo/db'
import { aiConversations } from '@repo/db/schema'
import { AppError, classifyError } from '@repo/errors'
import type { CurrentWorkspace } from '@/lib/workspace'
import { kuraBotFor } from './bots'
import type { KuraBotRef, KuraCardAction, KuraOutcome } from './protocol'

/**
 * Every change Kura can make, and the ONLY place it happens. A tool builds the action and puts it on a card; the chat
 * route runs it here after the person pressed yes (or picked a choice). The model cannot reach this file. Each change
 * goes through the same functions and checks as the screen it belongs to, filtered by the current workspace.
 *
 * Wave 3 adds the Jawaf changes (facts, Q&A, suggestions, bookings, contacts, follow-ups) to `REGISTRY`, each calling
 * the existing Jawaf functions - never a second copy of their rules.
 */

export interface ActionContext {
    userId: string
    workspace: CurrentWorkspace
    conversationId: string
}

export interface ActionResultView extends KuraOutcome {
    /** The chat's bot changed: the route tells the page so the chip follows. */
    bot?: KuraBotRef
}

/** `choice` is the pressed choice id of a question card (already checked to be on the stored card). */
type ActionHandler = (ctx: ActionContext, input: Record<string, unknown>, choice: string | undefined) => Promise<Omit<ActionResultView, 'ok'>>

const REGISTRY: Record<string, ActionHandler> = {
    /** The `choose_bot` question: the chat is now about this bot (the chip follows). */
    'bot.choose': async (ctx, _input, choice) => {
        if (!choice) throw new AppError('validation', 'No bot was picked.')
        const bot = await kuraBotFor(ctx.workspace, choice)
        if (!bot) throw new AppError('notfound', 'That bot is not in this workspace any more.')
        await db.update(aiConversations).set({ botId: bot.id })
            .where(and(eq(aiConversations.id, ctx.conversationId), eq(aiConversations.userId, ctx.userId), eq(aiConversations.workspaceId, ctx.workspace.id)))
        return { text: `This chat is now about ${bot.name}`, bot: { id: bot.id, name: bot.name } }
    },
}

/** Never throws: a refusal is an outcome too, in the same words the screen would use. */
export async function runApproved(ctx: ActionContext, action: KuraCardAction, choice?: string): Promise<ActionResultView> {
    const run = REGISTRY[action.name]
    if (!run) return { ok: false, text: 'This card is from an older version of Kura. Ask for it again.' }
    try {
        return { ok: true, ...(await run(ctx, action.input, choice)) }
    } catch (err) {
        if (!(err instanceof AppError)) console.error(`[kura] ${action.name} failed`, err instanceof Error ? err.message : err)
        return { ok: false, text: classifyError(err).userMessage }
    }
}
