import { z } from "zod"
import { JAWAF_CALL_SOURCES } from "@repo/boli/jawaf"
import { jawafIdSchema } from "./jawaf"

/** Jawaf voice call inputs (actions/jawaf-voice.action.ts). Browser-safe. Plan: plan/main/jawaf/jawaf-voice.md. */

export const jawafCallSetupSchema = z.object({
    botId: jawafIdSchema,
    source: z.enum(JAWAF_CALL_SOURCES),
})
export type JawafCallSetupInput = z.infer<typeof jawafCallSetupSchema>
