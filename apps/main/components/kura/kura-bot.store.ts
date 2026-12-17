import { create } from 'zustand'
import type { KuraBotOption } from '@/lib/ai/types'

/**
 * The composer's bot chip. Client only. `bots` are the workspace's Jawaf bots the person can use (read on the server by
 * kura-route.tsx); `botId` is the chat's bot, null = Normal. A new chat starts on Normal; opening a chat takes its
 * stored bot; the route's `bot` frame (a `choose_bot` answer, or the only bot used silently) moves the chip.
 */
interface KuraBotState {
    bots: KuraBotOption[]
    botId: string | null
    setBots: (bots: KuraBotOption[]) => void
    setBot: (botId: string | null) => void
}

export const useKuraBot = create<KuraBotState>((set) => ({
    bots: [],
    botId: null,
    setBots: (bots) => set((s) => ({ bots, botId: s.botId && bots.some((b) => b.id === s.botId) ? s.botId : null })),
    // A bot that is not in the list (deleted, another workspace) reads as Normal.
    setBot: (botId) => set((s) => ({ botId: botId && s.bots.some((b) => b.id === botId) ? botId : null })),
}))
