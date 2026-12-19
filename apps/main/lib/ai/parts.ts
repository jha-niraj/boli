import type { KuraCard, KuraCardAction, KuraCardForm, KuraCardState, KuraOutcome, KuraPart, KuraRecords, KuraUsage } from './protocol'

/**
 * Narrow stored `parts` jsonb and tool output. Rows are written by our own route; anything malformed (or a part from
 * the old tool-using AI page) is dropped, never thrown. Pure: the route, the turn loop and the page share it.
 */

type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
const str = (v: unknown, max = 500): string | undefined => (typeof v === 'string' && v.trim() ? v.slice(0, max) : undefined)
const href = (v: unknown): string | undefined => (typeof v === 'string' && v.startsWith('/') && !v.startsWith('//') ? v : undefined)

function asUsage(v: unknown): KuraUsage | null {
    if (!isObj(v)) return null
    return {
        inputTokens: num(v.inputTokens),
        outputTokens: num(v.outputTokens),
        reasoningTokens: num(v.reasoningTokens),
        costMicro: num(v.costMicro),
        ms: num(v.ms),
    }
}

function asLink(v: unknown): { label: string; href: string } | undefined {
    if (!isObj(v)) return undefined
    const label = str(v.label, 80)
    const to = href(v.href)
    return label && to ? { label, href: to } : undefined
}

export function asAction(v: unknown): KuraCardAction | undefined {
    return isObj(v) && typeof v.name === 'string' && isObj(v.input) ? { name: v.name, input: v.input } : undefined
}

/** An outside http(s) URL (a web source), or undefined. Never `javascript:` or a relative path. */
export function webUrl(v: unknown): string | undefined {
    if (typeof v !== 'string' || v.length > 2000) return undefined
    try {
        const u = new URL(v)
        return u.protocol === 'https:' || u.protocol === 'http:' ? u.href : undefined
    } catch {
        return undefined
    }
}

/** A tool's `_sources`: web pages an answer used. */
export function asSources(v: unknown): { title: string; url: string }[] {
    if (!Array.isArray(v)) return []
    return v.flatMap((s) => {
        if (!isObj(s)) return []
        const url = webUrl(s.url)
        return url ? [{ title: (str(s.title, 200) ?? url).trim(), url }] : []
    })
}

/** At most this many rows under one reply (the list scrolls inside its own box). */
export const MAX_RECORD_ROWS = 25

export function asRecords(v: unknown): KuraRecords | null {
    if (!isObj(v) || typeof v.title !== 'string' || !Array.isArray(v.rows)) return null
    const rows = v.rows.flatMap((r) => {
        if (!isObj(r) || typeof r.title !== 'string') return []
        const ref = isObj(r.ref) && typeof r.ref.kind === 'string' && typeof r.ref.id === 'string' ? { kind: r.ref.kind, id: r.ref.id } : undefined
        return [{ title: r.title.slice(0, 200), sub: str(r.sub, 300), meta: str(r.meta, 60), ref, url: webUrl(r.url) }]
    }).slice(0, MAX_RECORD_ROWS)
    if (!rows.length) return null
    return { title: v.title.slice(0, 120), rows, total: typeof v.total === 'number' ? v.total : undefined, all: asLink(v.all) }
}

function asForm(v: unknown): KuraCardForm | undefined {
    if (!isObj(v) || v.kind !== 'time' || typeof v.bookingId !== 'string' || typeof v.current !== 'string') return undefined
    return { kind: 'time', bookingId: v.bookingId.slice(0, 100), current: v.current.slice(0, 40), ...asWant(v.want) }
}

/** The day and times the person asked for (task 12b), checked: a YYYY-MM-DD day, up to 4 minute values in a day. */
function asWant(v: unknown): { want?: { day?: string; minutes?: number[] } } {
    if (!isObj(v)) return {}
    const day = typeof v.day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.day) ? v.day : undefined
    const minutes = Array.isArray(v.minutes)
        ? v.minutes.filter((m): m is number => typeof m === 'number' && Number.isInteger(m) && m >= 0 && m < 1440).slice(0, 4)
        : []
    return day || minutes.length ? { want: { ...(day ? { day } : {}), ...(minutes.length ? { minutes } : {}) } } : {}
}

/** A card from a tool's `_card` (its id becomes the tool call id) or from a stored part. */
export function asCard(v: unknown, id?: string): KuraCard | null {
    if (!isObj(v) || typeof v.title !== 'string') return null
    const cardId = id ?? (typeof v.id === 'string' ? v.id : null)
    if (!cardId) return null
    const action = asAction(v.action)
    if (v.kind === 'confirm') {
        const facts = Array.isArray(v.facts)
            ? v.facts.flatMap((f) => (isObj(f) && typeof f.label === 'string' && typeof f.value === 'string' ? [{ label: f.label.slice(0, 60), value: f.value.slice(0, 2000) }] : [])).slice(0, 8)
            : []
        return {
            kind: 'confirm', id: cardId, title: v.title.slice(0, 160), summary: str(v.summary, 300), facts,
            confirmLabel: str(v.confirmLabel, 40) ?? 'Confirm', cancelLabel: str(v.cancelLabel, 40), danger: v.danger === true, form: asForm(v.form), action,
        }
    }
    if (v.kind === 'question' && Array.isArray(v.choices)) {
        const choices = v.choices.flatMap((c) => (isObj(c) && typeof c.id === 'string' && typeof c.label === 'string' ? [{ id: c.id, label: c.label.slice(0, 120), sub: str(c.sub, 160) }] : [])).slice(0, 12)
        return choices.length ? { kind: 'question', id: cardId, title: v.title.slice(0, 160), prompt: str(v.prompt, 300), choices, action } : null
    }
    return null
}

function asOutcome(v: unknown): KuraOutcome | null {
    if (!isObj(v) || typeof v.text !== 'string') return null
    return { ok: v.ok === true, text: v.text.slice(0, 500), link: asLink(v.link) }
}

const CARD_STATES = new Set<KuraCardState>(['open', 'confirmed', 'cancelled', 'answered'])
const asCardState = (v: unknown): KuraCardState => (typeof v === 'string' && CARD_STATES.has(v as KuraCardState) ? (v as KuraCardState) : 'cancelled')

export function asParts(value: unknown): KuraPart[] {
    if (!Array.isArray(value)) return []
    const out: KuraPart[] = []
    for (const p of value) {
        if (!isObj(p)) continue
        if (p.type === 'text' && typeof p.text === 'string') out.push({ type: 'text', text: p.text })
        else if (p.type === 'thought' && typeof p.text === 'string') out.push({ type: 'thought', text: p.text, ms: num(p.ms) })
        else if (p.type === 'notice' && typeof p.text === 'string') out.push({ type: 'notice', text: p.text })
        else if (p.type === 'usage') {
            const usage = asUsage(p.usage)
            if (usage) out.push({ type: 'usage', usage })
        } else if (p.type === 'tool' && typeof p.id === 'string' && typeof p.name === 'string' && typeof p.label === 'string') {
            out.push({ type: 'tool', id: p.id, name: p.name, label: p.label, ok: p.ok !== false })
        } else if (p.type === 'records') {
            const records = asRecords(p.records)
            if (records) out.push({ type: 'records', records })
        } else if (p.type === 'card') {
            const card = asCard(p.card)
            if (card) out.push({ type: 'card', card, state: asCardState(p.state), answer: str(p.answer) })
        } else if (p.type === 'outcome') {
            const outcome = asOutcome(p.outcome)
            if (outcome) out.push({ type: 'outcome', outcome })
        }
    }
    return out
}
