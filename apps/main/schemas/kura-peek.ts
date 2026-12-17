import { z } from 'zod'
import { KURA_PEEK_KINDS } from '@/lib/ai/types'

/** A quick look from a Kura records row: what the row stands for. */
export const kuraPeekSchema = z.object({
    kind: z.enum(KURA_PEEK_KINDS),
    id: z.string().min(1).max(100),
})
export type KuraPeekInput = z.infer<typeof kuraPeekSchema>

/** The free times of a booking's service on one Nepal day (the move-booking form on a Kura card). */
export const kuraFreeTimesSchema = z.object({
    bookingId: z.string().min(1).max(100),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a day.'),
})
export type KuraFreeTimesInput = z.infer<typeof kuraFreeTimesSchema>
