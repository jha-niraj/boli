/**
 * Kura's wire protocol - newline-delimited JSON frames, one per line - and the stored message parts.
 *
 * CLIENT-SAFE: no imports. The route encodes frames, the page reads them. Kura runs on our own open model only. A reply
 * is thinking (optional), text, tool lines, record lists, at most one card, an outcome line, notices and one `usage`.
 *
 * THE SAFETY RULE (plan/main/kura/kura-tools.md): the model never writes. Its tools only read, or put a card on the
 * screen. A card's exact change (`action`) is built by the SERVER and stored with the message; it is stripped before a
 * card reaches the browser (`publicCard`). Pressing a card button SENDS A MESSAGE (`{ action: { cardId, choice } }`);
 * the route closes the card once and runs the stored change itself.
 */

/** What one reply used and cost - drawn as the meta line under it, and stored so a refresh keeps it. */
export interface KuraUsage {
    inputTokens: number
    outputTokens: number
    /** Thinking tokens (already part of outputTokens). */
    reasoningTokens: number
    costMicro: number
    /** Wall time of the reply, request to last token. */
    ms: number
}

// ─── Records, cards, outcomes ─────────────────────────────────────────────────

/** What a row stands for, so a press can open a quick look of it later (task 6). */
export interface KuraRef {
    /** 'bot' | 'conversation' | 'call' | 'contact' | 'booking' | ... */
    kind: string
    id: string
}

export interface KuraRecordRow {
    title: string
    /** One quiet line under the title. */
    sub?: string
    /** A short figure or time on the right. */
    meta?: string
    ref?: KuraRef
    /** An outside web page (a source of the answer): the row opens it in a new tab. http(s) only. */
    url?: string
}

/** Rows a tool found, drawn as a list under the reply. Web sources are records too (rows with a `url`). */
export interface KuraRecords {
    title: string
    rows: KuraRecordRow[]
    /** How many there are, when the rows are only the first of them. */
    total?: number
    /** A page with all of them (a route constant). */
    all?: { label: string; href: string }
}

/**
 * The exact change a card stands for, built by the server and stored with the message. Never sent to the browser, never
 * written or reworded by the model: the route runs it through lib/ai/actions.ts after a yes.
 */
export interface KuraCardAction {
    name: string
    input: Record<string, unknown>
}

export interface KuraConfirmCard {
    kind: 'confirm'
    /** The tool call id that showed it. */
    id: string
    /** "Add a fact to Himalaya Dental" */
    title: string
    /** One line on what happens. */
    summary?: string
    /** What it is about, label by label ("Fact - Closed on Saturdays"). */
    facts: { label: string; value: string }[]
    confirmLabel: string
    cancelLabel?: string
    /** Takes something away: the button says so. */
    danger?: boolean
    /**
     * A small form filled on the card before the yes (task 6): `time` = pick a new start for a booking from its free
     * times. The press then sends `confirm@<ISO instant>`; the route checks the format and the change re-checks the time.
     */
    form?: KuraCardForm
    action?: KuraCardAction
}

export interface KuraCardForm {
    kind: 'time'
    /** The booking whose free times the form reads (the browser already has it on the row). */
    bookingId: string
    /** The current start, ISO - the form opens on its day. */
    current: string
    /**
     * What the person asked for, read from their words ("2 pm tomorrow"): the form opens on `day` and preselects the
     * first free time among `minutes` (Nepal minutes after midnight, most literal first). Only a suggestion: they still
     * press the button.
     */
    want?: { day?: string; minutes?: number[] }
}

/** The choice a time form sends: `confirm@` + the ISO instant. */
export const TIME_CHOICE = 'confirm@'

export interface KuraQuestionCard {
    kind: 'question'
    id: string
    title: string
    /** One line under the title. */
    prompt?: string
    /** The answers; `id` is what a press sends back. */
    choices: { id: string; label: string; sub?: string }[]
    /** Run with the chosen id after a press (e.g. `bot.choose`). None = the answer is only told to the model. */
    action?: KuraCardAction
}

export type KuraCard = KuraConfirmCard | KuraQuestionCard

export type KuraCardState = 'open' | 'confirmed' | 'cancelled' | 'answered'

/** How a pressed card ended, in the server's own words - never the model's. */
export interface KuraOutcome {
    ok: boolean
    text: string
    link?: { label: string; href: string }
}

/** The bot the chat is about (the composer chip). */
export interface KuraBotRef {
    id: string
    name: string
}

/** The card as the browser may see it: the stored action stays on the server. */
export function publicCard(card: KuraCard): KuraCard {
    if (!card.action) return card
    return { ...card, action: undefined }
}

// ─── Stored parts (what a refresh re-renders) ─────────────────────────────────

export type KuraPart =
    | { type: 'text'; text: string }
    /** The model's thinking on this turn and how long it took. One per message, first. */
    | { type: 'thought'; text: string; ms?: number }
    | { type: 'notice'; text: string }
    | { type: 'usage'; usage: KuraUsage }
    /** A tool that ran: its short label ("Looked at your bots") and whether it worked. */
    | { type: 'tool'; id: string; name: string; label: string; ok: boolean; /** Page only, while it runs. Never stored. */ running?: boolean }
    | { type: 'records'; records: KuraRecords }
    | { type: 'card'; card: KuraCard; state: KuraCardState; answer?: string }
    | { type: 'outcome'; outcome: KuraOutcome }

/**
 * `offline`: Boli's model did not answer (llama-server down, tunnel gone). `credits`: out of credits. `rate`: too many
 * requests this minute. Each becomes a designed state on the page, never a raw error.
 */
export type KuraErrorCode = 'offline' | 'credits' | 'rate' | 'invalid' | 'unknown'

export type KuraFrame =
    | { t: 'meta'; conversationId: string; userMessageId: string; assistantMessageId: string; title: string }
    | { t: 'text'; d: string }
    | { t: 'reasoning'; d: string }
    | { t: 'reasoning-end'; ms: number }
    /** A tool started (`call`) or ended. `id` is the tool call id. */
    | { t: 'tool'; id: string; name: string; label: string; state: 'call' | 'done' | 'error' }
    | { t: 'records'; records: KuraRecords }
    /** A card is waiting on the person (already without its action). The turn ends after it. */
    | { t: 'card'; card: KuraCard }
    /** The card this turn answered, now closed (the page folds it). */
    | { t: 'card-closed'; cardId: string; state: Exclude<KuraCardState, 'open'>; answer?: string }
    | { t: 'outcome'; outcome: KuraOutcome }
    /** The chat's bot changed (a `choose_bot` answer, or the only bot used silently): the chip follows. */
    | { t: 'bot'; bot: KuraBotRef | null }
    | { t: 'notice'; text: string }
    | { t: 'usage'; usage: KuraUsage; balanceMicro: number | null }
    | { t: 'error'; code: KuraErrorCode; message: string }
    | { t: 'done' }

export function encodeFrame(frame: KuraFrame): string {
    return `${JSON.stringify(frame)}\n`
}

const FRAME_TYPES = new Set([
    'meta', 'text', 'reasoning', 'reasoning-end', 'tool', 'records', 'card', 'card-closed', 'outcome', 'bot', 'notice', 'usage', 'error', 'done',
])

function isFrame(v: unknown): v is KuraFrame {
    return typeof v === 'object' && v !== null && 't' in v && typeof v.t === 'string' && FRAME_TYPES.has(v.t)
}

/** Read an NDJSON frame stream, calling `onFrame` for each complete frame. Resolves when the stream ends. */
export async function readFrameStream(body: ReadableStream<Uint8Array>, onFrame: (frame: KuraFrame) => void): Promise<void> {
    const reader = body.getReader()
    const decoder = new TextDecoder()
    let buffer = ''
    const flush = (line: string) => {
        const trimmed = line.trim()
        if (!trimmed) return
        try {
            const parsed: unknown = JSON.parse(trimmed)
            if (isFrame(parsed)) onFrame(parsed)
        } catch { /* a broken line is skipped, never fatal */ }
    }
    for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        let nl = buffer.indexOf('\n')
        while (nl !== -1) {
            flush(buffer.slice(0, nl))
            buffer = buffer.slice(nl + 1)
            nl = buffer.indexOf('\n')
        }
    }
    flush(buffer + decoder.decode())
}
