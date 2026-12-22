import 'server-only'
import { tool } from '@repo/ai'
import { db, and, count, eq, gte, ne } from '@repo/db'
import { jawafContact, jawafConversation } from '@repo/db/schema'
import { ROUTES } from '@/lib/navigation'
import type { KuraRecords } from './protocol'
import { jawafGate, newTurnState, plainly, remember, showCard, toModelOutput, type ToolContext } from './tool-kit'
import { KURA_TOOL_ORDER, KURA_TOOL_SPECS, type KuraToolName } from './tool-specs'
import { jawafChangeTools } from './tools-change'
import { jawafReadTools } from './tools-jawaf'
import { webTools } from './tools-web'
import { memoryTools } from './tools-memory'
import { platformTools } from './tools-platform'

/**
 * Kura's tools. THE RULE: no tool here writes. A tool reads, or puts a card on the screen; the card carries the exact
 * change (`action`), built here from the database, and only a person's press runs it (lib/ai/actions.ts, from the route).
 *
 * Every read is filtered by the CURRENT workspace (from the session, never from the model) and gated with
 * `canUseProduct(ws, 'jawaf')`. A bot id never comes from the model either: the tools work on the chat's chosen bot.
 *
 * Where things live: the model-facing half (names, descriptions, schemas, order) in ./tool-specs.ts (pure - the eval
 * sends the same); shared plumbing and the output conventions in ./tool-kit.ts; the bot tools here; the Jawaf reads in
 * ./tools-jawaf.ts; the web in ./tools-web.ts.
 *
 * Caching (tools sit at the very start of the prompt): descriptions and schemas are FIXED text; who is asking lives in
 * the closure; the list and its order are the same on every request (`KURA_TOOL_ORDER`).
 */

export type { ToolContext, ToolTurnState } from './tool-kit'
export { KURA_TOOL_ORDER, type KuraToolName } from './tool-specs'

const DAY_MS = 24 * 60 * 60 * 1000

/** The activity line per tool, while it runs and after. */
export const KURA_TOOL_LABELS: Record<KuraToolName, string> = {
    list_bots: 'Looked at your bots',
    choose_bot: 'Checked which bot',
    knowledge: 'Looked in the bot\'s knowledge',
    conversations: 'Looked at the chats and calls',
    read_conversation: 'Read the conversation',
    contacts: 'Looked at the contacts',
    bookings: 'Looked at the bookings',
    change_knowledge: 'Prepared a knowledge change',
    change_record: 'Prepared a change',
    read_link: 'Read the link',
    web_search: 'Searched the web',
    remember: 'Prepared something to remember',
    recall_memory: 'Looked in what Kura remembers',
    forget_memory: 'Prepared something to forget',
    account: 'Looked at your account',
    bot_status: 'Checked the bot\'s status',
}

export function buildTools(ctx: ToolContext) {
    const state = newTurnState()

    const jawaf = () => jawafGate(ctx)

    const tools = {
        list_bots: tool({
            ...KURA_TOOL_SPECS.list_bots,
            toModelOutput,
            execute: () => plainly(async () => {
                jawaf()
                if (!ctx.bots.length) return { bots: [], note: 'This workspace has no Jawaf bot yet. One is made under Jawaf.' }
                const since = new Date(Date.now() - 7 * DAY_MS)
                const ws = ctx.workspace.id
                const [convs, contacts] = await db.batch([
                    db.select({ botId: jawafConversation.botId, n: count() }).from(jawafConversation)
                        .where(and(eq(jawafConversation.workspaceId, ws), ne(jawafConversation.channel, 'playground'), gte(jawafConversation.startedAt, since)))
                        .groupBy(jawafConversation.botId),
                    db.select({ botId: jawafContact.botId, n: count() }).from(jawafContact)
                        .where(eq(jawafContact.workspaceId, ws))
                        .groupBy(jawafContact.botId),
                ])
                const convOf = new Map(convs.map((r) => [r.botId, r.n]))
                const contactsOf = new Map(contacts.map((r) => [r.botId, r.n]))
                const bots = ctx.bots.map((b) => ({
                    name: b.name,
                    status: b.status,
                    conversationsLast7Days: convOf.get(b.id) ?? 0,
                    contacts: contactsOf.get(b.id) ?? 0,
                    chosen: ctx.bot?.id === b.id,
                }))
                const records: KuraRecords = remember(state, {
                    title: 'Your Jawaf bots',
                    rows: ctx.bots.map((b, i) => ({
                        title: b.name,
                        sub: `${b.status === 'live' ? 'Live' : 'Draft'} - ${bots[i]?.contacts ?? 0} contacts`,
                        meta: `${bots[i]?.conversationsLast7Days ?? 0} chats, 7 days`,
                        ref: { kind: 'bot', id: b.id },
                    })),
                    total: ctx.bots.length,
                    all: { label: 'Open Jawaf', href: ROUTES.jawaf },
                })
                return { bots, _records: records, _summary: `Showed ${ctx.bots.length} Jawaf bots` }
            }),
        }),

        choose_bot: tool({
            ...KURA_TOOL_SPECS.choose_bot,
            toModelOutput,
            execute: () => plainly(async () => {
                jawaf()
                if (ctx.bot) return { chosen: ctx.bot.name, _summary: `Working on the bot ${ctx.bot.name}` }
                if (!ctx.bots.length) return { problem: 'This workspace has no Jawaf bot yet. One is made under Jawaf.' }
                if (ctx.bots.length === 1) {
                    // One bot: used silently, the chip follows (the route stores it on the chat).
                    const only = ctx.bots[0]!
                    state.autoBot = only
                    return { chosen: only.name, _summary: `Working on the bot ${only.name}` }
                }
                return showCard(state, {
                    kind: 'question',
                    title: 'Which bot do you mean?',
                    prompt: 'Kura will use it for the rest of this chat. You can change it in the box below.',
                    choices: ctx.bots.map((b) => ({ id: b.id, label: b.name, sub: b.status === 'live' ? 'Live' : 'Draft' })),
                    action: { name: 'bot.choose', input: {} },
                }, 'A question with the bots is on the screen. Stop and wait for the answer.')
            }),
        }),

        ...jawafReadTools(ctx, state),
        ...jawafChangeTools(ctx, state),
        ...webTools(ctx),
        ...memoryTools(ctx, state),
        ...platformTools(ctx, state),
    }

    return { tools, state }
}

export type KuraTools = ReturnType<typeof buildTools>['tools']
