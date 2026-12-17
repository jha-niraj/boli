import { isSoundOn } from "@repo/ui/components/ui/sounds"
import type { JawafCallSource } from "@repo/boli/jawaf"
import { reportJawafCall } from "@/actions/jawaf-call.action"
import { getJawafCallSetup } from "@/actions/jawaf-voice.action"
import { MicError, type CallDeps } from "./call-controller"

/**
 * The real microphone, ring tone, tab lock and server behind a call. Browser only. Copied from Relay (call-browser.ts).
 * Nothing here is dashboard-only: the public page and the widget use the same deps with source `public` / `widget`.
 */

/** A Web Lock is let go by the browser itself when a tab closes or crashes, so a call can never block the next one. */
function takePhone(): Promise<(() => void) | null> {
    if (!navigator.locks) return Promise.resolve(() => undefined)
    return new Promise((resolve) => {
        navigator.locks
            .request("boli-jawaf-call", { signal: AbortSignal.timeout(700) }, () => new Promise<void>((free) => resolve(() => free())))
            .catch(() => resolve(null))
    })
}

const MIC_PROBLEMS: Record<string, MicError["problem"]> = {
    NotAllowedError: "denied", SecurityError: "denied", NotFoundError: "missing", OverconstrainedError: "missing",
}

/** Asked before the ring, the way a caller has a phone in hand. Held until the SDK opens its own, then let go. */
async function openMic() {
    if (!navigator.mediaDevices?.getUserMedia || typeof AudioWorkletNode === "undefined") throw new MicError("unsupported")
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
        return { stop: () => stream.getTracks().forEach((t) => t.stop()) }
    } catch (err) {
        throw new MicError(MIC_PROBLEMS[err instanceof Error ? err.name : ""] ?? "busy")
    }
}

/** The ring a Nepali caller knows: two short 400 Hz bursts, then two seconds of quiet. Made here, so no file to load. */
function ring(seconds: number) {
    if (!isSoundOn()) return { stop: () => undefined }
    try {
        const ctx = new AudioContext()
        const tone = ctx.createOscillator()
        const volume = ctx.createGain()
        tone.frequency.value = 400
        volume.gain.value = 0
        tone.connect(volume).connect(ctx.destination)
        const from = ctx.currentTime + 0.1
        for (let at = 0; at < seconds; at += 3) {
            for (const burst of [at, at + 0.6]) {
                volume.gain.setTargetAtTime(0.06, from + burst, 0.012)
                volume.gain.setTargetAtTime(0, from + burst + 0.4, 0.02)
            }
        }
        tone.start()
        ctx.resume().catch(() => undefined)
        let stopped = false
        return { stop: () => { if (!stopped) { stopped = true; ctx.close().catch(() => undefined) } } }
    } catch {
        return { stop: () => undefined } // No sound is no reason not to ring.
    }
}

const loadLine = () => import("./call-line")

export function browserCallDeps(input: { botId: string; source: JawafCallSource }): CallDeps {
    return {
        takePhone, openMic, ring, now: () => Date.now(),
        setup: async () => {
            const r = await getJawafCallSetup({ botId: input.botId, source: input.source })
            if (!r.success) throw new Error(r.error ?? "The call could not start. Try again in a moment.")
            return r.data
        },
        warmUp: () => { loadLine().catch(() => undefined) },
        connect: async (setup, handlers) => (await loadLine()).openCallLine(setup, handlers),
        report: async (report) => {
            const r = await reportJawafCall(report)
            if (!r.success) throw new Error(r.error ?? "The call could not be saved.")
            return r.data
        },
    }
}
