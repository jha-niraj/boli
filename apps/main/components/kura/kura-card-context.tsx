'use client'

import { createContext, useContext } from 'react'
import type { PressFn } from './kura-parts'

/**
 * What a message needs to draw its card part: which card is still answerable (the open card on the LATEST assistant
 * message), whether the right column holds it (wide) or the chat does (phone), and the press. Provided by kura-page.tsx.
 */
export interface KuraCardContextValue {
    liveCardId: string | null
    /** Wide screens: the card sits in the right column and the chat shows a pointer with Open. */
    inColumn: boolean
    busy: boolean
    onPress: PressFn
    onOpenCard: () => void
}

const noop = () => undefined

export const KuraCardContext = createContext<KuraCardContextValue>({ liveCardId: null, inColumn: false, busy: false, onPress: noop, onOpenCard: noop })

export function useKuraCardContext(): KuraCardContextValue {
    return useContext(KuraCardContext)
}
