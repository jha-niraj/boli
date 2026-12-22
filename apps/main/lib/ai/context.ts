/**
 * The per-turn context block - everything that changes from turn to turn. It goes AFTER the history as a late system
 * message and is stored with the user's message (`ai_message.context`), so later turns replay it unchanged and the
 * cached history prefix never moves. Never put any of this in the system prompt (lib/ai/system-prompt.ts).
 */

const NEPAL_DAY = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const NEPAL_TIME = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', hour: 'numeric', minute: '2-digit', hour12: true })
const NEPAL_ISO = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' })

export interface TurnContextInput {
    name: string
    workspace: string
    /** The chat's bot, or null for Normal. */
    bot: { name: string } | null
    /** How many Jawaf bots the person can pick from (0 = none, or no Jawaf access). */
    botCount: number
    /** The page the person is on. */
    page: string
    /** How a card pressed this turn ended, in words for the model. */
    outcome?: string
    /**
     * The reply's language and script when the person wrote Nepali (Devanagari, Romanized or mixed), from the route's
     * script check. Left out for English, so this English block never pulls a Nepali question into English.
     */
    reply?: string
    /**
     * What the person and the workspace asked Kura to remember (lib/ai/memory.ts `memoryBlock`): their preferences and
     * the workspace's pinned memories. Here, never in the frozen system prompt: it differs per person (task 19).
     */
    memory?: string
    now?: Date
}

export function turnContext(input: TurnContextInput): string {
    const now = input.now ?? new Date()
    const bot = input.bot
        ? `Chosen bot: ${input.bot.name}.`
        : input.botCount === 0
            ? 'Chosen bot: none (this workspace has no Jawaf bot the person can use).'
            : 'Chosen bot: none (Normal chat).'
    return [
        `Person: ${input.name}, in the workspace ${input.workspace}.`,
        bot,
        `Page: ${input.page}.`,
        `Now in Nepal: ${NEPAL_DAY.format(now)}, ${NEPAL_TIME.format(now)}. Today is ${NEPAL_ISO.format(now)}.`,
        ...(input.memory ? [input.memory] : []),
        ...(input.outcome ? [input.outcome] : []),
        ...(input.reply ? [input.reply] : []),
    ].join('\n')
}
