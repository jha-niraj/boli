import { AgentState, BrowserAudioInterface, ConversationAgent, InteractionType, type AudioData, type InteractionConfig } from "sarvam-conv-ai-sdk/browser"
import type { JawafCallReady } from "@/lib/jawaf/voice/types"
import type { CallLine, LineHandlers } from "./call-controller"
import { readStartError } from "./call-machine"
import { rms16, TalkOver } from "./talk-over"

/**
 * The Sarvam SDK (sarvam-conv-ai-sdk 0.0.42), behind the few things a call needs. Loaded only once the phone rings.
 * Copied from Relay (priya-line.ts, 2026-12-15). Read from its source, the SDK leaves these to us:
 * - `stop()` while it is still connecting does not stop it: the socket opens anyway. So stop again once `start()` is back.
 * - `stop()` while the microphone is being opened leaves that microphone on.
 * - a dropped connection calls no callback except telemetry, and does not free the microphone.
 * - it stops the agent's voice only when the server says "interrupted", which it often does not (talk-over.ts).
 * - "the conversation is over" arrives while the agent's goodbye is still playing.
 * - its first request is `<baseUrl>orgs/<org>/workspaces/<ws>/apps/<app>/url?interaction_type=call`: baseUrl is our
 *   proxy with the call id in the path (lib/jawaf/voice/proxy.ts), and `apiKey` is empty (the proxy adds the real one).
 * - the start message carries `agent_variables`, `initial_bot_message` and `initial_language_name` over the socket.
 */
const proxyBase = (callId: string) => `/api/jawaf/voice/runtime/${encodeURIComponent(callId)}/`
const GOODBYE_MAX_MS = 10_000
/** The hum Sarvam may play behind the agent is far below this; the voice is above it. */
const AGENT_VOICE = 0.03
const ignore = () => undefined
const wait = (ms: number) => new Promise<void>((resolve) => { setTimeout(resolve, ms) })

/** The SDK's language enum is not exported by its browser entry; its values are the plain names ("Hindi", "English"). */
type LanguageName = NonNullable<InteractionConfig["initial_language_name"]>
const sdkLanguage = (name: JawafCallReady["languageName"]): LanguageName => (name as string) as LanguageName

class LineAudio extends BrowserAudioInterface {
    private over = false
    muted = false
    private closing: Promise<void> | null = null
    private playsUntil = 0
    /** Until when the agent's VOICE can be heard, not the hum behind it. */
    private talksUntil = 0
    private held = false
    private readonly talkOver = new TalkOver()
    private readonly onOpen: () => void
    private readonly onFail: (err: unknown) => void
    private readonly onHold: (held: boolean) => void

    constructor(onOpen: () => void, onFail: (err: unknown) => void, onHold: (held: boolean) => void) {
        super(16000)
        this.onHold = onHold
        this.onOpen = onOpen
        this.onFail = onFail
    }

    override async start(send: (audio: AudioData, frames: number) => Promise<void>): Promise<void> {
        try {
            await super.start((audio, frames) => {
                this.hold(this.talkOver.frame(this.muted ? 0 : rms16(audio), performance.now() < this.talksUntil))
                return send(audio, frames)
            })
        } catch (err) {
            await super.stop().catch(ignore)
            if (!this.over) this.onFail(err)
            throw err
        }
        // Hung up while the browser was still opening the microphone: put it away again.
        if (this.over) await super.stop().catch(ignore)
        else this.onOpen()
    }

    override stop(): Promise<void> {
        this.over = true
        this.closing ??= super.stop().catch(ignore)
        return this.closing
    }

    override async output(audio: AudioData, sampleRate = 16000): Promise<void> {
        if (this.over) return
        this.playsUntil = Math.max(performance.now(), this.playsUntil) + (audio.length / 2 / sampleRate) * 1000
        if (rms16(audio) > AGENT_VOICE) this.talksUntil = this.playsUntil + 300
        await super.output(audio, sampleRate)
    }

    override interrupt(): void {
        this.playsUntil = 0
        this.talksUntil = 0
        this.talkOver.reset()
        super.interrupt()
        this.hold(false)
    }

    /** While the caller talks over the agent it is silent here. If Sarvam did not stop it, it is heard again after them. */
    private hold(held: boolean): void {
        if (this.held === held || this.over) return
        this.held = held
        this.setOutputGain(held ? 0 : 1)
        this.onHold(held)
    }

    /** Resolves when what the agent already said has been heard. */
    async played(): Promise<void> {
        const latest = performance.now() + GOODBYE_MAX_MS
        do { await wait(250) } while (!this.over && performance.now() < Math.min(this.playsUntil, latest))
    }
}

export function openCallLine(setup: JawafCallReady, on: LineHandlers): CallLine {
    let closed = false
    let connected = false
    let finishing = false
    let micError: unknown = null

    const audio = new LineAudio(on.onMicOpen, (err) => {
        micError = err
        finish(() => on.onLost("Your microphone stopped working."))
    }, (held) => {
        // Let go: Sarvam either stopped the agent (the state below says so) or it is still talking and is heard again.
        if (!closed) on.onSpeaker(held || sdk.getState() !== AgentState.SPEAKING ? "caller" : "agent")
    })
    const referenceId = (): string | null => {
        try { return sdk.reference_id || null } catch { return null }
    }
    const sdk = new ConversationAgent({
        apiKey: "", // The proxy adds the real one on the server.
        baseUrl: proxyBase(setup.callId),
        config: {
            org_id: setup.agent.orgId, workspace_id: setup.agent.workspaceId, app_id: setup.agent.appId,
            user_identifier: setup.agent.callerId, user_identifier_type: "custom",
            interaction_type: InteractionType.CALL, input_sample_rate: 16000, output_sample_rate: 16000,
            agent_variables: { ...setup.variables },
            initial_bot_message: setup.greeting,
            initial_language_name: sdkLanguage(setup.languageName),
        },
        audioInterface: audio,
        stateCallback: (state) => {
            if (closed) return
            if (state === AgentState.CONNECTED && !connected) {
                connected = true
                on.onConnected(sdk.getInteractionId() ?? null, referenceId())
            }
            if (state === AgentState.SPEAKING) on.onSpeaker("agent")
            if (state === AgentState.LISTENING) on.onSpeaker("caller")
        },
        transcriptCallback: async (msg) => {
            if (!closed && typeof msg.content === "string") on.onCaption(String(msg.role) === "bot" ? "agent" : "caller", msg.content)
        },
        // Speech is rarely above 0.2 RMS; spread it over the whole dial.
        audioLevelCallback: (level) => { if (!closed) on.onLevel(Math.min(1, level.rms * 6)) },
        endCallback: async () => { agentEnded() },
        telemetryCallback: (event) => {
            if (closed) return
            if (event.name === "network_offline") on.onNetwork(true)
            if (event.name === "network_online") on.onNetwork(false)
            if (event.name === "ws_disconnected" && !finishing) {
                const { code } = event.properties as { code?: number }
                // 1000 = closed on purpose by the other side, which is a normal end.
                if (connected && code === 1000) agentEnded()
                else finish(() => on.onLost())
            }
        },
    })

    // The SDK drops its own socket promise, so a failed connection also surfaces as an unhandled rejection. It is
    // handled (above, through telemetry); only these two are silenced.
    const silence = (e: PromiseRejectionEvent) => {
        const known = e.reason instanceof Error && e.reason.message === "WebSocket connection error"
        if (known || (micError !== null && e.reason === micError)) e.preventDefault()
    }
    window.addEventListener("unhandledrejection", silence)

    const stop = () => { sdk.stop().catch(ignore) }
    function close() {
        if (closed) return
        closed = true
        stop()
        setTimeout(() => window.removeEventListener("unhandledrejection", silence), 5000)
    }
    function finish(tell: () => void) {
        if (closed) return
        close()
        tell()
    }
    function agentEnded() {
        if (closed || finishing) return
        finishing = true
        sdk.mute()
        audio.played().then(() => finish(on.onEnded), () => finish(on.onEnded))
    }

    sdk.start().then(
        () => { if (closed) stop() },
        (err: unknown) => {
            const { message, notSetUp } = readStartError(err instanceof Error ? err.message : "")
            finish(() => on.onFailed(message, notSetUp))
        },
    )
    return { setMuted: (muted) => { audio.muted = muted; if (muted) sdk.mute(); else sdk.unmute() }, close }
}
