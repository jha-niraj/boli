import type { KuraCardState, KuraPart, KuraRecords, KuraOutcome, KuraCard } from '@/lib/ai/protocol'
import type { ChatViewMessage } from '@/lib/ai/types'
import { useKuraChat } from '@/stores/kura-chat.store'

/**
 * Part mutations for the tool frames (tool lines, records, cards, outcomes), applied to Kura's chat store with
 * `setState` so the store file keeps its small text-and-thinking API. One update per frame; tool frames are rare
 * (token frames are coalesced per animation frame in use-kura-send.ts).
 */

function mapParts(messageId: string, fn: (parts: KuraPart[]) => KuraPart[]) {
    useKuraChat.setState((s) => ({
        messages: s.messages.map((m): ChatViewMessage => (m.id === messageId ? { ...m, parts: fn(m.parts) } : m)),
    }))
}

/** A tool started: a running line (`ok` is decided when it ends). Ended: the same line, done or failed. */
export function setToolLine(messageId: string, line: { id: string; name: string; label: string }, state: 'call' | 'done' | 'error') {
    mapParts(messageId, (parts) => {
        const at = parts.findIndex((p) => p.type === 'tool' && p.id === line.id)
        const next: KuraPart = { type: 'tool', ...line, ok: state !== 'error', running: state === 'call' }
        if (at === -1) return [...parts, next]
        const copy = [...parts]
        copy[at] = next
        return copy
    })
}

/** A stopped or broken turn: no tool line keeps spinning. */
export function settleTools(messageId: string) {
    mapParts(messageId, (parts) => (parts.some((p) => p.type === 'tool' && p.running)
        ? parts.map((p) => (p.type === 'tool' && p.running ? { ...p, running: false } : p))
        : parts))
}

export function addRecords(messageId: string, records: KuraRecords) {
    mapParts(messageId, (parts) => [...parts, { type: 'records', records }])
}

export function addCard(messageId: string, card: KuraCard) {
    mapParts(messageId, (parts) => [...parts, { type: 'card', card, state: 'open' }])
}

export function addOutcome(messageId: string, outcome: KuraOutcome) {
    mapParts(messageId, (parts) => [{ type: 'outcome', outcome }, ...parts.filter((p) => p.type !== 'outcome')])
}

/** The card this turn answered: folded wherever it is in the transcript. */
export function closeCard(cardId: string, state: Exclude<KuraCardState, 'open'>, answer?: string) {
    useKuraChat.setState((s) => ({
        messages: s.messages.map((m) => (m.parts.some((p) => p.type === 'card' && p.card.id === cardId)
            ? { ...m, parts: m.parts.map((p) => (p.type === 'card' && p.card.id === cardId ? { ...p, state, answer } : p)) }
            : m)),
    }))
}

/** The one open card the person can still answer: on the LATEST assistant message only (older ones moved on). */
export function latestOpenCard(messages: ChatViewMessage[]): { messageId: string; card: KuraCard } | null {
    for (let i = messages.length - 1; i >= 0; i--) {
        const m = messages[i]!
        if (m.role !== 'assistant') continue
        for (const p of m.parts) if (p.type === 'card' && p.state === 'open') return { messageId: m.id, card: p.card }
        return null
    }
    return null
}
