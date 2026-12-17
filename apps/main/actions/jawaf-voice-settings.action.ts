"use server"

/**
 * Jawaf Settings > Voice (plan/main/jawaf/jawaf-voice.md task 9). Only async exports. Every export checks the session
 * and the current workspace's Jawaf level itself: reading needs view, saving and the "Hear it" sample need manage (the
 * same level as the rest of Settings), and the bot is always loaded through `loadBot(workspace, bot)`.
 */
import { and, db, eq } from "@repo/db"
import { jawafBot } from "@repo/db/schema"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { isSarvamConfigured, textToSpeech } from "@repo/sarvamai"
import { loadBot } from "@/lib/jawaf/bots"
import { greetingFor } from "@/lib/jawaf/voice/setup"
import { requireSession } from "@/lib/session"
import { requireWorkspaceAccess } from "@/lib/workspace"
import { readVoiceSettings } from "@/app/(main)/jawaf/settings/_lib/settings-data"
import { jawafIdSchema } from "@/schemas/jawaf"
import { jawafVoiceSampleSchema, saveJawafVoiceSettingsSchema, type JawafVoiceSampleInput, type SaveJawafVoiceSettingsInput } from "@/schemas/jawaf-voice-settings"
import type { JawafVoiceSample, JawafVoiceSettings } from "@/types/jawaf-settings"

export async function getJawafVoiceSettings(botId: string): Promise<ActionResult<JawafVoiceSettings>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await readVoiceSettings(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.voice.settings.get")
    }
}

/** Save the whole Voice tab. A blank greeting goes back to the default one. The next call carries the new values. */
export async function saveJawafVoiceSettings(input: SaveJawafVoiceSettingsInput): Promise<ActionResult<JawafVoiceSettings>> {
    try {
        await requireSession({ fresh: true })
        const parsed = saveJawafVoiceSettingsSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the voice settings.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        const bot = await loadBot(ws.id, parsed.data.botId)
        const d = parsed.data
        const [row] = await db.update(jawafBot)
            .set({
                voiceEnabled: d.voiceEnabled,
                voiceLanguage: d.voiceLanguage,
                voiceSpeaker: d.voiceSpeaker,
                voiceGreeting: d.voiceGreeting ? d.voiceGreeting : null,
                updatedAt: new Date(),
            })
            .where(and(eq(jawafBot.id, bot.id), eq(jawafBot.workspaceId, ws.id)))
            .returning()
        if (!row) return failWith("notfound", "That bot could not be found.")
        return ok(await readVoiceSettings(row))
    } catch (err) {
        return fail(err, "jawaf.voice.settings.save")
    }
}

/**
 * "Hear it": the greeting the agent would open with (the default one for the language, with the bot's name), spoken by
 * the chosen Bulbul voice. Nepali text goes to a Hindi voice (hi-IN), as on a call. Returns the MP3 as base64; nothing
 * is stored. Sarvam bills the characters (about 100 a press).
 */
export async function getJawafVoiceSample(input: JawafVoiceSampleInput): Promise<ActionResult<JawafVoiceSample>> {
    try {
        await requireSession()
        const parsed = jawafVoiceSampleSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Choose a voice first.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        const bot = await loadBot(ws.id, parsed.data.botId)
        if (!isSarvamConfigured()) {
            console.warn("[jawaf voice] sample: SARVAM_API_KEY is not set")
            return failWith("quota", "Voice samples are not set up on this server yet: SARVAM_API_KEY is not set.")
        }
        const lang = parsed.data.voiceLanguage
        const text = greetingFor({ name: bot.name, voiceGreeting: null, voiceLanguage: lang })
        const tts = await textToSpeech({
            text,
            languageCode: lang === "en" ? "en-IN" : "hi-IN",
            ...(parsed.data.voiceSpeaker ? { speaker: parsed.data.voiceSpeaker } : {}),
            timeoutMs: 20_000,
        })
        return ok({ audioBase64: tts.audioBase64, contentType: tts.contentType })
    } catch (err) {
        return fail(err, "jawaf.voice.sample")
    }
}
