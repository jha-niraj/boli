import { z } from "zod"
import { JAWAF_CONTACT_STATUSES } from "@repo/boli/jawaf"
import { jawafIdSchema } from "./jawaf"

/** Jawaf > Conversations and Contacts inputs (actions/jawaf/inbox.action.ts). Browser-safe. */

export const jawafConversationRefSchema = z.object({ botId: jawafIdSchema, id: jawafIdSchema })
export type JawafConversationRefInput = z.input<typeof jawafConversationRefSchema>

export const markJawafHandledSchema = z.object({ botId: jawafIdSchema, id: jawafIdSchema, handled: z.boolean() })
export type MarkJawafHandledInput = z.input<typeof markJawafHandledSchema>

export const saveJawafContactSchema = z.object({
    botId: jawafIdSchema,
    id: jawafIdSchema,
    status: z.enum(JAWAF_CONTACT_STATUSES),
    notes: z.string().max(5000, "Keep notes under 5,000 characters."),
    followUpDay: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a follow-up date.").nullable(),
    assignedToId: jawafIdSchema.nullable(),
})
export type SaveJawafContactInput = z.input<typeof saveJawafContactSchema>
