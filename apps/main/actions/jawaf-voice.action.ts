"use server"

/**
 * Jawaf voice calls - Server Actions (plan/main/jawaf/jawaf-voice.md task 4). Only async exports. Each checks its caller
 * itself inside lib/jawaf/voice/setup.ts: a practice call the session and the workspace's Jawaf access, a public /
 * widget call a public, unpaused bot with Voice on and the visitor cookie.
 */
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { callSetupFor } from "@/lib/jawaf/voice/setup"
import type { JawafCallSetup } from "@/lib/jawaf/voice/types"
import { jawafCallSetupSchema, type JawafCallSetupInput } from "@/schemas/jawaf-voice"

/**
 * Get ready to call a bot: writes the jawaf_call row (in_progress) and returns what the browser SDK needs - the agent
 * ids (never the key), the input variables (with the signed call token), the greeting and the language. Voice off or
 * Sarvam not set up -> `{ ready: false, notReady }` with a sentence to show.
 */
export async function getJawafCallSetup(input: JawafCallSetupInput): Promise<ActionResult<JawafCallSetup>> {
    try {
        const parsed = jawafCallSetupSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That call could not start.")
        return ok(await callSetupFor(parsed.data))
    } catch (err) {
        return fail(err, "jawaf.voice.setup")
    }
}
