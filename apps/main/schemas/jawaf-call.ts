import { z } from "zod"
import { jawafIdSchema } from "./jawaf"

/**
 * Jawaf voice calls after they end (plan/main/jawaf/jawaf-voice.md tasks 6-8): the hang-up report, the Conversations
 * refresh, a call's sheet, its follow-ups, and Sarvam's webhook body. Plain schemas, browser-safe.
 */

/** Sarvam's interaction id looks like `<YYYYMMDD>/<id>`; the app-runtime reference id is opaque. */
const sarvamId = z.string().trim().min(1).max(200).regex(/^[\w\-/.:]+$/, "That is not a Sarvam call id.")

export const reportJawafCallSchema = z.object({
    callId: jawafIdSchema,
    interactionId: sarvamId.nullable(),
    referenceId: sarvamId.nullable(),
})
export type ReportJawafCallInput = z.input<typeof reportJawafCallSchema>

export const jawafCallRefSchema = z.object({ botId: jawafIdSchema, callId: jawafIdSchema })
export type JawafCallRefInput = z.input<typeof jawafCallRefSchema>

export const setJawafFollowUpSchema = z.object({ botId: jawafIdSchema, id: jawafIdSchema, done: z.boolean() })
export type SetJawafFollowUpInput = z.input<typeof setJawafFollowUpSchema>

// --- Sarvam's webhook (phone deployments, later) -----------------------------------------------------------------------

const date = z.string().nullish().catch(null).transform((v) => {
    const d = v ? new Date(/Z|[+-]\d\d:\d\d$/.test(v) ? v : `${v}Z`) : null
    return d && !Number.isNaN(d.getTime()) ? d : undefined
})
const variables = z.record(z.string(), z.unknown()).nullish().catch(null)
const optionalText = z.string().nullish().catch(null)

/** Only the call id is required. A field in a shape we do not know is left out, and the call is still stored. */
export const sarvamCallWebhookSchema = z.looseObject({
    app_id: optionalText,
    interaction_id: sarvamId,
    reference_id: optionalText,
    user_phone_number: optionalText,
    agent_phone_number: optionalText,
    duration: z.number().nullish().catch(null),
    start_datetime: date,
    end_datetime: date,
    agent_variables: variables,
    final_agent_variables: variables,
    interaction_transcript: z.array(z.unknown()).nullish().catch(null),
})
export type SarvamCallWebhook = z.infer<typeof sarvamCallWebhookSchema>
