import { z } from 'zod'
import { MEMORY_KIND_VALUES, MEMORY_MAX_CHARS, MEMORY_SCOPE_VALUES } from '@/types/kura-memory'

/** Settings > Kura memory forms (actions/kura-memory.action.ts). */

const text = z.string().trim().min(3, 'Write a few words for Kura to remember.').max(MEMORY_MAX_CHARS, `Keep it under ${MEMORY_MAX_CHARS} characters.`)

export const addMemorySchema = z.object({
    scope: z.enum(MEMORY_SCOPE_VALUES),
    kind: z.enum(MEMORY_KIND_VALUES),
    text,
    pinned: z.boolean().optional(),
})
export type AddMemoryInput = z.infer<typeof addMemorySchema>

export const editMemorySchema = z.object({
    id: z.string().min(1).max(100),
    kind: z.enum(MEMORY_KIND_VALUES).optional(),
    text: text.optional(),
    pinned: z.boolean().optional(),
})
export type EditMemoryInput = z.infer<typeof editMemorySchema>

export const memoryIdSchema = z.object({ id: z.string().min(1).max(100) })
