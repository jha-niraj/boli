// Runs one call: what each phase opens, it also closes. Copied from Relay (call-controller.ts, 2026-12-15), without the
// front-desk answer and the heartbeat reports: a Jawaf call is reported once, when it is over (the server fetches the
// rest from Sarvam by the interaction id).
import type { JawafCallReady, JawafCallSetup } from "@/lib/jawaf/voice/types"
import { callReducer, IDLE, OVER, reportFor, RING_SECONDS, type CallEvent, type CallReport, type CallState, type MicProblem, type Speaker } from "./call-machine"

/** Thrown by `openMic`, so the screen can say what to do about it. */
export class MicError extends Error {
    readonly problem: MicProblem
    constructor(problem: MicProblem) { super(problem); this.problem = problem }
}

export interface LineHandlers {
    onConnected: (interactionId: string | null, referenceId: string | null) => void
    /** The SDK has its own hold on the microphone now. */
    onMicOpen: () => void
    onSpeaker: (who: Speaker) => void
    onCaption: (role: Speaker, text: string) => void
    onLevel: (level: number) => void
    onNetwork: (offline: boolean) => void
    onEnded: () => void
    onLost: (message?: string) => void
    onFailed: (message: string, notSetUp: boolean) => void
}
export interface CallLine { setMuted: (on: boolean) => void; close: () => void }
interface Stoppable { stop: () => void }

/** Everything the call touches outside itself. Real ones: call-browser.ts. Fakes: a test. */
export interface CallDeps {
    /** Holds "the phone" across tabs. Null = another tab has it. */
    takePhone: () => Promise<(() => void) | null>
    setup: () => Promise<JawafCallSetup>
    openMic: () => Promise<Stoppable>
    ring: (seconds: number) => Stoppable
    /** Fetches the voice code while it rings, so picking up is instant. */
    warmUp: () => void
    connect: (setup: JawafCallReady, handlers: LineHandlers) => Promise<CallLine>
    /** Saves the call; resolves with its conversation once there is one. */
    report: (report: CallReport) => Promise<{ conversationId: string | null }>
    now: () => number
}

const CONNECT_TIMEOUT_MS = 20_000
/** A short drop heals itself; after this the other side has gone. */
const OFFLINE_MS = 8_000

/**
 * `gen` goes up with every new call and every stop, so an answer that arrives late (a permission given after hanging
 * up) is put away instead of used.
 */
export class CallController {
    private state: CallState = IDLE
    private gen = 0
    private readonly listeners = new Set<() => void>()
    private readonly deps: CallDeps
    private phone: (() => void) | null = null
    private mic: Stoppable | null = null
    private tone: Stoppable | null = null
    private line: CallLine | null = null
    private phaseTimer: ReturnType<typeof setTimeout> | undefined
    private offlineTimer: ReturnType<typeof setTimeout> | undefined
    /** Straight to the dial, about 30 times a second: too often for React state. */
    onLevel: ((level: number) => void) | null = null

    constructor(deps: CallDeps) { this.deps = deps }

    getState = () => this.state
    subscribe = (fn: () => void) => { this.listeners.add(fn); return () => { this.listeners.delete(fn) } }

    start = () => this.send({ type: "START" })
    hangUp = () => {
        // Hung up while the microphone was still being asked for: the call row exists, so close it too.
        const before = this.state
        this.send({ type: "HANG_UP", at: this.deps.now() })
        if (before.phase === "asking" && before.setup) {
            this.deps.report({ callId: before.setup.callId, interactionId: null, referenceId: null }).catch(() => undefined)
        }
    }
    toggleMute = () => {
        const on = !this.state.muted
        this.send({ type: "MUTE", on })
        if (this.state.muted === on) this.line?.setMuted(on)
    }
    saveAgain = () => this.saveFinal()
    /** Leaving the page: the call is over, the microphone is free, and the call is still reported. */
    dispose = () => { this.hangUp(); this.release() }

    private send(event: CallEvent) {
        const before = this.state
        this.state = callReducer(before, event)
        if (this.state === before) return
        if (this.state.phase !== before.phase) this.enter()
        this.listeners.forEach((fn) => fn())
    }

    /** `same()` is true only while this is still the same call. */
    private guard() {
        const gen = this.gen
        return () => gen === this.gen
    }

    private enter() {
        const { phase } = this.state
        clearTimeout(this.phaseTimer)
        if (phase !== "ringing") this.quiet()
        if (OVER.has(phase)) {
            this.release()
            this.saveFinal()
            return
        }
        switch (phase) {
            case "preparing": this.release(); this.prepare().catch(() => undefined); break
            case "asking": this.ask().catch(() => undefined); break
            case "ringing":
                this.tone = this.deps.ring(RING_SECONDS)
                this.deps.warmUp()
                this.phaseTimer = setTimeout(() => this.send({ type: "RING_OUT" }), RING_SECONDS * 1000)
                break
            case "connecting":
                this.phaseTimer = setTimeout(() => this.send({ type: "LOST", at: this.deps.now(), message: "Nobody picked up in time." }), CONNECT_TIMEOUT_MS)
                this.connect().catch(() => undefined)
                break
        }
    }

    private async prepare() {
        const same = this.guard()
        const phone = await this.deps.takePhone()
        if (!same()) { phone?.(); return }
        if (!phone) { this.send({ type: "BUSY" }); return }
        this.phone = phone
        try {
            const setup = await this.deps.setup()
            if (same()) this.send({ type: "READY", setup })
        } catch (err) {
            if (same()) this.send({ type: "FAILED", message: err instanceof Error && err.message ? err.message : "The call could not start. Try again in a moment." })
        }
    }

    private async ask() {
        const same = this.guard()
        try {
            const mic = await this.deps.openMic()
            if (!same()) { mic.stop(); return }
            this.mic = mic
            this.send({ type: "MIC_OK", at: this.deps.now() })
        } catch (err) {
            if (same()) this.send({ type: "MIC_REFUSED", problem: err instanceof MicError ? err.problem : "busy" })
        }
    }

    private async connect() {
        const setup = this.state.setup
        if (!setup) return
        const same = this.guard()
        const when = <A extends unknown[]>(fn: (...args: A) => void) => (...args: A) => { if (same()) fn(...args) }
        const now = this.deps.now
        try {
            const line = await this.deps.connect(setup, {
                onConnected: when((interactionId, referenceId) => this.send({ type: "CONNECTED", interactionId, referenceId, at: now() })),
                onMicOpen: when(() => this.freeMic()),
                onSpeaker: when((who) => this.send({ type: "SPEAKER", who })),
                onCaption: when((role, text) => this.send({ type: "CAPTION", role, text, at: now() })),
                onLevel: when((level) => this.onLevel?.(this.state.muted && this.state.speaker === "caller" ? 0 : level)),
                onNetwork: when((offline) => this.network(offline)),
                onEnded: when(() => this.send({ type: "AGENT_ENDED", at: now() })),
                onLost: when((message) => this.send({ type: "LOST", at: now(), message })),
                onFailed: when((message, notSetUp) => this.send({ type: "FAILED", message, notSetUp })),
            })
            if (same()) this.line = line
            else line.close()
        } catch {
            if (same()) this.send({ type: "FAILED", message: "The voice part of this page did not load. Check your internet and call again." })
        }
    }

    private network(offline: boolean) {
        clearTimeout(this.offlineTimer)
        this.send({ type: "NETWORK", offline })
        if (offline) this.offlineTimer = setTimeout(() => this.send({ type: "LOST", at: this.deps.now() }), OFFLINE_MS)
    }

    private quiet() { this.tone?.stop(); this.tone = null }
    private freeMic() { this.mic?.stop(); this.mic = null }

    private release() {
        this.gen++
        clearTimeout(this.phaseTimer)
        clearTimeout(this.offlineTimer)
        this.quiet()
        this.freeMic()
        this.line?.close()
        this.line = null
        this.phone?.()
        this.phone = null
    }

    private saveFinal() {
        const report = reportFor(this.state)
        if (!report || this.state.save.status === "saving" || this.state.save.status === "saved") return
        const same = this.guard()
        this.send({ type: "SAVING" })
        this.deps.report(report).then(
            (saved) => { if (same()) this.send({ type: "SAVED", conversationId: saved.conversationId }) },
            () => { if (same()) this.send({ type: "SAVE_FAILED" }) },
        )
    }
}
