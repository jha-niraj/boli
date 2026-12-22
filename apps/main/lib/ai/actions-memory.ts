import 'server-only'
import { z } from 'zod'
import { AppError } from '@repo/errors'
import { KURA_MEMORY_KINDS, KURA_MEMORY_MAX_CHARS, KURA_MEMORY_SCOPES } from '@repo/db/schema'
import { ROUTES } from '@/lib/navigation'
import type { ActionHandler } from './actions'
import { forgetMemory, saveMemory } from './memory'

/**
 * The memory changes Kura can make after a yes (plan/main/kura/kura-tools.md task 19). The stored input was built by
 * lib/ai/tools-memory.ts; lib/ai/memory.ts re-checks access NOW (Kura access; workspace scope = owner or Jawaf manager)
 * and filters every write by the current workspace (and the person, for their own preferences).
 */

const settingsLink = { label: 'Open Kura memory', href: ROUTES.settingsKuraMemory }

function parse<T extends z.ZodType>(schema: T, input: Record<string, unknown>): z.infer<T> {
    const r = schema.safeParse(input)
    if (!r.success) throw new AppError('validation', 'This card is from an older version of Kura. Ask for it again.')
    return r.data
}

export const MEMORY_ACTIONS: Record<string, ActionHandler> = {
    'memory.save': async (ctx, input) => {
        const a = parse(z.object({
            scope: z.enum(KURA_MEMORY_SCOPES),
            kind: z.enum(KURA_MEMORY_KINDS),
            text: z.string().min(3).max(KURA_MEMORY_MAX_CHARS),
            pinned: z.boolean(),
        }), input)
        const { row, existed } = await saveMemory({ userId: ctx.userId, workspace: ctx.workspace }, a)
        const whose = row.scope === 'user' ? 'for you' : `for everyone in ${ctx.workspace.name}`
        return { text: existed ? `Kura already remembered this ${whose}` : `Kura will remember this ${whose}`, link: settingsLink }
    },

    'memory.forget': async (ctx, input) => {
        const a = parse(z.object({ id: z.string().min(1).max(100) }), input)
        const row = await forgetMemory({ userId: ctx.userId, workspace: ctx.workspace }, a.id)
        return { text: `Forgot "${row.text.slice(0, 80)}"`, link: settingsLink }
    },
}
