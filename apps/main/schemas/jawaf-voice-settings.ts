import { z } from "zod"
import { JAWAF_VOICE_LANGUAGES } from "@repo/boli/jawaf"
import { BULBUL_V3_SPEAKER_IDS } from "@repo/sarvamai/speakers"
import { jawafIdSchema } from "./jawaf"

/** Settings > Voice inputs (actions/jawaf-voice-settings.action.ts). Browser-safe. Plan: plan/main/jawaf/jawaf-voice.md task 9. */

export const JAWAF_VOICE_GREETING_MAX = 300

const speaker = z.string().trim().refine((v) => BULBUL_V3_SPEAKER_IDS.includes(v as (typeof BULBUL_V3_SPEAKER_IDS)[number]), "Choose a voice from the list.")

export const saveJawafVoiceSettingsSchema = z.object({
    botId: jawafIdSchema,
    voiceEnabled: z.boolean(),
    voiceLanguage: z.enum(JAWAF_VOICE_LANGUAGES),
    voiceSpeaker: speaker.nullable(),
    voiceGreeting: z.string().trim().max(JAWAF_VOICE_GREETING_MAX, `Keep the greeting under ${JAWAF_VOICE_GREETING_MAX} characters.`).nullable(),
})
export type SaveJawafVoiceSettingsInput = z.infer<typeof saveJawafVoiceSettingsSchema>

export const jawafVoiceSampleSchema = z.object({
    botId: jawafIdSchema,
    voiceLanguage: z.enum(JAWAF_VOICE_LANGUAGES),
    voiceSpeaker: speaker.nullable(),
})
export type JawafVoiceSampleInput = z.infer<typeof jawafVoiceSampleSchema>
