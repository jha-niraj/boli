/**
 * A voice call's transcript, read the same way whoever reported it (plan/main/jawaf/jawaf-voice.md tasks 6-7). Sarvam
 * writes a call down in two shapes: the analytics API (`original_transcript` + `translate_transcript`, a browser call)
 * and the webhook (`interaction_transcript` with `indic_text` / `en_text`, a phone call later). Both become CallTurn[];
 * the save writes turn i as message i, and the review numbers the same turns, so a turn number always finds its message.
 *
 * Framework-free and pure. Never log what is read here (the caller's words are personal data).
 */

export interface CallTurn {
    role: "caller" | "agent"
    /** What was said, in the language it was said in. */
    text: string
    /** Sarvam's English of it, when it differs. */
    textEn?: string
}

const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : {})
const str = (v: unknown): string => (typeof v === "string" ? v.replaceAll("\0", "").trim() : "")

/** One turn of the agent and one of the caller are each kept to this many characters. */
const TURN_MAX_CHARS = 4000

function turn(role: unknown, said: string, en: string): CallTurn | null {
    const text = (said || en).slice(0, TURN_MAX_CHARS)
    if (!text) return null
    const english = en && en !== text ? en.slice(0, TURN_MAX_CHARS) : undefined
    return { role: role === "user" ? "caller" : "agent", text, ...(english ? { textEn: english } : {}) }
}

/** The analytics API shape: `original_transcript[i]` with its English at `translate_transcript[i]`. */
export function turnsFromInteraction(i: { original_transcript?: unknown; translate_transcript?: unknown }): CallTurn[] {
    const said = Array.isArray(i.original_transcript) ? i.original_transcript : []
    const english = Array.isArray(i.translate_transcript) ? i.translate_transcript : []
    return said.flatMap((t, n) => {
        const o = obj(t)
        const one = turn(o.role, str(o.text), str(obj(english[n]).text))
        return one ? [one] : []
    })
}

/** The webhook shape: `interaction_transcript[i]` = { role, indic_text, en_text }. */
export function turnsFromWebhook(items: unknown): CallTurn[] {
    return (Array.isArray(items) ? items : []).flatMap((t) => {
        const o = obj(t)
        const one = turn(o.role, str(o.indic_text), str(o.en_text))
        return one ? [one] : []
    })
}

/** Whichever shape a stored `jawaf_call.raw` holds. */
export function turnsFromRaw(raw: unknown): CallTurn[] {
    const o = obj(raw)
    if (Array.isArray(o.original_transcript)) return turnsFromInteraction(o)
    if (Array.isArray(o.interaction_transcript)) return turnsFromWebhook(o.interaction_transcript)
    return []
}
