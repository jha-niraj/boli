'use client'

import { createContext, useContext } from 'react'
import type { KuraRef } from '@/lib/ai/protocol'
import type { PressFn } from './kura-parts'

/**
 * What a message needs to draw its card part: which card is still answerable (the open card on the LATEST assistant
 * message), whether the right column holds it (wide) or the chat does (phone), the press, and a row's quick look.
 * Provided by kura-page.tsx.
 */
export interface KuraCardContextValue {
    liveCardId: string | null
    /** Wide screens: the card sits in the right column and the chat shows a pointer with Open. */
    inColumn: boolean
    busy: boolean
    onPress: PressFn
    onOpenCard: () => void
    /** A records row pressed: its quick look opens in the right column (a sheet on a phone). */
    onPeek: (ref: KuraRef) => void
}

const noop = () => undefined

export const KuraCardContext = createContext<KuraCardContextValue>({ liveCardId: null, inColumn: false, busy: false, onPress: noop, onOpenCard: noop, onPeek: noop })

export function useKuraCardContext(): KuraCardContextValue {
    return useContext(KuraCardContext)
}
