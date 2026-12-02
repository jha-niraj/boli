import { z } from "zod"
import { jawafIdSchema } from "./jawaf"

/** Jawaf > Insights and Your data inputs (actions/jawaf/insights.action.ts, data.action.ts). Browser-safe. */

export const jawafInsightsSchema = z.object({
    botId: jawafIdSchema,
    windowDays: z.union([z.literal(7), z.literal(30), z.literal(90)]),
})
export type JawafInsightsInput = z.input<typeof jawafInsightsSchema>

/** A delete names the bot as typed by the person; the server compares it to the bot's name again. */
export const jawafDataDeleteSchema = z.object({
    botId: jawafIdSchema,
    confirmName: z.string().trim().min(1, "Type the bot's name to confirm.").max(200),
})
export type JawafDataDeleteInput = z.input<typeof jawafDataDeleteSchema>
