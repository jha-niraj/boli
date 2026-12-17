import { SARVAM_VOICE_RATE } from "@repo/boli/jawaf"

/**
 * What a call costs on Sarvam's side (plan/main/jawaf/jawaf-voice.md task 7). Sarvam reports no billed length for a
 * call, so it is billed per STARTED minute (a 61-second call is 2 minutes) at the rate seen 2026-12-14
 * (@repo/boli/jawaf SARVAM_VOICE_RATE). Integer micro-credits; nothing is charged during the experiment.
 */
export function sarvamCallCost(seconds: number | null | undefined): { billedSeconds: number; minutes: number; costMicro: number } {
    const s = typeof seconds === "number" && Number.isFinite(seconds) && seconds > 0 ? seconds : 0
    const minutes = Math.ceil(s / 60)
    return { billedSeconds: minutes * 60, minutes, costMicro: minutes * SARVAM_VOICE_RATE.creditsMicroPerMinute }
}
