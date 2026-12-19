import { z } from 'zod'

/**
 * Kura's tool definitions: name, description and input schema - the part the MODEL sees. PURE (zod only, no server
 * code) so the eval script (`scripts/kura-tools-eval.mts`) sends exactly what Kura sends; `lib/ai/tools.ts` adds the
 * `execute` half.
 *
 * FROZEN TEXT: tools sit at the very start of the prompt, so a change here moves llama-server's cached prefix for every
 * chat. Short on purpose: boli-chat is Gemma 4 E4B (4B) with an 8192-token context. Few tools, few arguments, enums over
 * free text, no `.default()` (a default can turn an optional field into a required one in the JSON schema; the tools
 * apply their own defaults). A tool added here is added to KURA_TOOL_ORDER, to the labels in tools.ts, to the rules in
 * system-prompt.ts and to the eval's prompts in the same edit.
 */

/** Time windows a read can be asked for, in Nepal days ("7d" = the last 7 days, today included). */
export const KURA_WINDOWS = ['today', 'yesterday', '7d', '30d', 'month', 'all'] as const
export type KuraWindow = typeof KURA_WINDOWS[number]

/** Jawaf channels (packages/boli/src/jawaf.ts JAWAF_CHANNELS, kept literal here so this file stays dependency-free). */
export const KURA_CHANNELS = ['link', 'qr', 'widget', 'api', 'playground', 'call'] as const
export type KuraChannel = typeof KURA_CHANNELS[number]

export const KURA_KNOWLEDGE_KINDS = ['overview', 'facts', 'qa', 'draft', 'pages'] as const
export type KuraKnowledgeKind = typeof KURA_KNOWLEDGE_KINDS[number]

export const KURA_CONVERSATION_SHOWS = ['list', 'count', 'top_questions', 'unanswered', 'follow_ups'] as const
export type KuraConversationShow = typeof KURA_CONVERSATION_SHOWS[number]

export const KURA_LIST_SHOWS = ['list', 'count'] as const
export type KuraListShow = typeof KURA_LIST_SHOWS[number]

export const KURA_BOOKING_DAYS = ['today', 'tomorrow', '7d'] as const
export type KuraBookingDay = typeof KURA_BOOKING_DAYS[number]

export const KURA_BOOKING_STATUSES = ['held', 'confirmed', 'cancelled', 'done', 'no_show'] as const

/** What change_knowledge may propose. */
export const KURA_KNOWLEDGE_CHANGES = ['add_fact', 'add_qa', 'edit_answer', 'approve', 'discard'] as const
export type KuraKnowledgeChange = typeof KURA_KNOWLEDGE_CHANGES[number]

/**
 * What change_record may set. The row's kind (from the last list) says what it is: contacts take new / contacted / won /
 * lost / note, bookings confirmed / cancelled / done / no_show / move, a call's follow-ups done.
 */
export const KURA_RECORD_CHANGES = ['new', 'contacted', 'won', 'lost', 'note', 'confirmed', 'cancelled', 'done', 'no_show', 'move'] as const
export type KuraRecordChange = typeof KURA_RECORD_CHANGES[number]

const window = z.enum(KURA_WINDOWS)
/** A row of the last list shown, by its number (the model never sees ids). */
const row = z.number().int().min(1).max(25).optional()
const show = z.enum(KURA_LIST_SHOWS).optional().describe('count = only the number')

export const KURA_TOOL_SPECS = {
    list_bots: {
        description: 'List the Jawaf bots of this workspace: name, live or draft, visitor conversations in the last 7 days, contacts. Shows them on screen.',
        inputSchema: z.object({}),
    },
    choose_bot: {
        description: 'Find out which Jawaf bot the person means. Call it when they ask about their bot and no bot is chosen.',
        inputSchema: z.object({}),
    },
    knowledge: {
        description: 'What the chosen bot knows. With query: search it (prices, hours, rules). Without: kind facts, qa, draft (waiting for review), pages, or overview (counts).',
        inputSchema: z.object({
            query: z.string().max(200).optional(),
            kind: z.enum(KURA_KNOWLEDGE_KINDS).optional(),
        }),
    },
    conversations: {
        description: 'Visitor chats and phone calls of the chosen bot. channel call = phone calls. show: count (how many), list, top_questions (asked most), unanswered (the bot could not answer), follow_ups (open follow-ups from calls). query = words said in them.',
        inputSchema: z.object({
            window: window.optional(),
            channel: z.enum(KURA_CHANNELS).optional(),
            query: z.string().max(100).optional(),
            show: z.enum(KURA_CONVERSATION_SHOWS).optional(),
        }),
    },
    read_conversation: {
        description: 'One chat or call in full (row = its number in the last list): the messages, and a call\'s summary and follow-ups.',
        inputSchema: z.object({ row, id: z.string().max(80).optional() }),
    },
    contacts: {
        description: 'People who left their name or number with the chosen bot. query = a name, number or word.',
        inputSchema: z.object({
            window: window.optional(),
            query: z.string().max(100).optional(),
            show,
        }),
    },
    bookings: {
        description: 'Bookings of the chosen bot (appointments, visits) for today, tomorrow or the next 7 days.',
        inputSchema: z.object({
            day: z.enum(KURA_BOOKING_DAYS).optional(),
            status: z.enum(KURA_BOOKING_STATUSES).optional(),
            show,
        }),
    },
    change_knowledge: {
        description: 'Change the bot\'s knowledge after a yes on a card. add_fact (text), add_qa (question, text = answer), edit_answer (row or question, text = new answer), approve or discard a draft (row; none = all).',
        inputSchema: z.object({
            what: z.enum(KURA_KNOWLEDGE_CHANGES),
            row,
            question: z.string().max(300).optional(),
            text: z.string().max(1000).optional(),
        }),
    },
    change_record: {
        description: 'Change a contact, booking or follow-up (row = its number in the last list) after a yes on a card. Contacts: new, contacted, won, lost, note (text). Bookings: confirmed, cancelled, done, no_show, move. Follow-ups: done.',
        inputSchema: z.object({
            row,
            to: z.enum(KURA_RECORD_CHANGES),
            text: z.string().max(500).optional(),
        }),
    },
    read_link: {
        description: 'Read one web page from a link the person gave. Returns its text and the source.',
        inputSchema: z.object({ url: z.string().max(2000) }),
    },
    web_search: {
        description: 'Search the web for current facts (news, rates, rules, prices). Returns short extracts with sources.',
        inputSchema: z.object({ query: z.string().max(200) }),
    },
} as const

/** The order tools are sent in - fixed, so the cached prefix never moves. */
export const KURA_TOOL_ORDER = [
    'list_bots', 'choose_bot', 'knowledge', 'conversations', 'read_conversation', 'contacts', 'bookings', 'change_knowledge', 'change_record',
    'read_link', 'web_search',
] as const satisfies readonly (keyof typeof KURA_TOOL_SPECS)[]
export type KuraToolName = typeof KURA_TOOL_ORDER[number]

/**
 * Which tools the model SEES, by the chip (lead, 2026-12-17): all 11 at once dropped the eval from 95% to 72% (Gemma 4
 * E4B wrote tool calls as text or asked instead of acting). Normal chat gets the bot pickers and the web; with a bot
 * chosen (by the chip, or choose_bot this turn) it gets that bot's reads and changes and the web. Each set is fixed,
 * so its cached prefix holds for a whole conversation.
 */
export const KURA_TOOLS_NORMAL = ['list_bots', 'choose_bot', 'read_link', 'web_search'] as const satisfies readonly KuraToolName[]
export const KURA_TOOLS_BOT = [
    'list_bots', 'knowledge', 'conversations', 'read_conversation', 'contacts', 'bookings', 'change_knowledge', 'change_record', 'read_link', 'web_search',
] as const satisfies readonly KuraToolName[]
export function kuraToolsFor(botActive: boolean): readonly KuraToolName[] {
    return botActive ? KURA_TOOLS_BOT : KURA_TOOLS_NORMAL
}

/**
 * Rough prompt tokens the tool list adds: 11 tools as JSON schema are about 4,300 characters (2026-12-17, with the two
 * change tools), about 1,300 tokens at 3.3 characters a token, rounded up for Gemma's tool template. `npx tsx
 * apps/main/scripts/kura-tools-eval.mts --tokens` prints it again. The chat route's budget check uses it.
 */
export const KURA_TOOLS_TOKENS = 1350
