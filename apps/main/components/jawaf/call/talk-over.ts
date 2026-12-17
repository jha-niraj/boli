// Is the caller talking over the agent? Pure, no browser in it. Copied from Relay (talk-over.ts, 2026-12-15). Sarvam
// stops the agent by itself only when ITS ear hears the caller through the agent's voice, and that fails often (owner's
// call, 2026-12-15). So the browser listens too: the moment the caller speaks up the agent falls silent here, which
// also lets Sarvam hear the caller clearly and stop it for good.

/** One microphone frame is 30 ms. */
const FRAME_MS = 30
/** Of the last 10 frames, this many must be a voice: about a fifth of a second. A click or a cough is shorter. */
const WINDOW = 10
const NEEDED = 7
/** Silence this long ends it. Shorter than the pause between two sentences would make the agent stutter back in. */
const RELEASE_MS = 900
/** Quieter than this is never a voice (RMS, 0 to 1). */
const MIN_LEVEL = 0.02
/** The agent's own voice leaks back through the speaker. A caller must be this much louder than that leak. */
const OVER_ECHO = 3

export function rms16(pcm: Uint8Array): number {
    const view = new DataView(pcm.buffer, pcm.byteOffset, pcm.byteLength)
    const n = Math.floor(pcm.byteLength / 2)
    let sum = 0
    for (let i = 0; i < n; i++) { const v = view.getInt16(i * 2, true) / 32768; sum += v * v }
    return n ? Math.sqrt(sum / n) : 0
}

export class TalkOver {
    private recent: boolean[] = []
    private echo = MIN_LEVEL / 2
    private quietMs = 0
    private talking = false

    /** One frame: how loud the microphone is, and whether the agent can be heard right now. True = it must be silent. */
    frame(level: number, agentIsTalking: boolean): boolean {
        const voice = level > Math.max(MIN_LEVEL, this.echo * OVER_ECHO)
        if (this.talking) {
            // The agent is silent now, so there is no echo to beat: the plain limit, or a soft end of a sentence lets it back in.
            this.quietMs = level > MIN_LEVEL ? 0 : this.quietMs + FRAME_MS
            if (this.quietMs >= RELEASE_MS) this.reset()
            return this.talking
        }
        if (!agentIsTalking) { this.recent = []; return false }
        if (!voice) this.echo = this.echo * 0.95 + level * 0.05
        this.recent = [...this.recent.slice(1 - WINDOW), voice]
        if (this.recent.filter(Boolean).length >= NEEDED) { this.talking = true; this.quietMs = 0 }
        return this.talking
    }

    reset(): void { this.talking = false; this.recent = []; this.quietMs = 0 }
}
