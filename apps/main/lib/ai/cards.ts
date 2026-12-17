import { TIME_CHOICE, type KuraCard, type KuraCardState, type KuraPart } from './protocol'

/**
 * Card helpers shared by the route and the page. Pure.
 *
 * A press is turned into TWO strings by the server from the STORED card: `content` (what the model reads, naming exactly
 * what happened, so it does not show the same card again) and `display` (the bubble, as the person would have said it).
 */

/** A plain typed yes under ONE open confirm card is the same as pressing its button. English, Romanized and Devanagari. */
const YES = /^(yes|y|yeah|yep|yes please|ok|okay|sure|go ahead|do it|confirm|haan|han|ha|ho|hajur|huncha|hunchha|thik cha|thikai cha|हो|हजुर|हुन्छ|हाँ|हां|ठिक छ)[\s.!।]*$/i

export function isTypedYes(text: string): boolean {
    return YES.test(text.trim())
}

export interface PressReply {
    state: Exclude<KuraCardState, 'open'>
    /** True = run the card's stored action. */
    run: boolean
    /** For a question card: the chosen choice id. */
    choice?: string
    content: string
    display: string
}

const NEPAL_WHEN = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true })
/** "Thu 18 Dec, 3:15 pm" in Nepal time, the same on the server and in the browser. */
export const nepalSlot = (d: Date): string => NEPAL_WHEN.format(d)

const ISO = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?Z$/
const DAY_MS = 86_400_000

/** The instant a time form sent (`confirm@<ISO>`): a real time from now to 120 days ahead, or null. */
export function timeChoice(choice: string, now: Date = new Date()): Date | null {
    if (!choice.startsWith(TIME_CHOICE)) return null
    const iso = choice.slice(TIME_CHOICE.length)
    if (!ISO.test(iso)) return null
    const d = new Date(iso)
    const t = d.getTime()
    if (!Number.isFinite(t) || t < now.getTime() - 5 * 60_000 || t > now.getTime() + 120 * DAY_MS) return null
    return d
}

/** What a press means, or null when the choice is not on the card (a forged or stale press). */
export function pressReply(card: KuraCard, choice: string, typed?: string): PressReply | null {
    if (card.kind === 'confirm') {
        // A card with a form takes its yes only WITH the form's value (a plain yes cannot say which time).
        if (card.form?.kind === 'time') {
            if (choice !== 'cancel') {
                const at = timeChoice(choice)
                if (!at) return null
                const when = nepalSlot(at)
                return { state: 'confirmed', run: true, choice: at.toISOString(), content: `[I pressed "${card.confirmLabel}" on the card "${card.title}" and picked ${when}.]`, display: typed ?? `${card.confirmLabel}: ${when}` }
            }
        } else if (choice === 'confirm') {
            return { state: 'confirmed', run: true, content: `[I pressed "${card.confirmLabel}" on the card "${card.title}".]`, display: typed ?? card.confirmLabel }
        }
        if (choice === 'cancel') {
            const no = card.cancelLabel ?? 'Not now'
            return { state: 'cancelled', run: false, content: `[I pressed "${no}" on the card "${card.title}". Do nothing.]`, display: typed ?? no }
        }
        return null
    }
    const picked = card.choices.find((c) => c.id === choice)
    if (!picked) return null
    return { state: 'answered', run: !!card.action, choice: picked.id, content: `[My answer to "${card.title}": ${picked.label}]`, display: typed ?? picked.label }
}

/** The open card of a message, if any (at most one a turn). */
export function openCardOf(parts: KuraPart[]): Extract<KuraPart, { type: 'card' }> | null {
    for (const p of parts) if (p.type === 'card' && p.state === 'open') return p
    return null
}

const STATE_WORD: Record<Exclude<KuraCardState, 'open'>, string> = {
    confirmed: 'Done',
    cancelled: 'Not done',
    answered: 'Answered',
}

export function cardStateWord(state: KuraCardState, stale: boolean): string {
    if (state === 'open') return stale ? 'Moved on' : 'Waiting for you'
    return STATE_WORD[state]
}
