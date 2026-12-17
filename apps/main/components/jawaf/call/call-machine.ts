// The life of one call as a PURE function: state + event -> state. No browser, no SDK, no clock of its own, so every
// transition can be tested in plain node. call-controller.ts does the work each phase needs; call-stage.tsx draws it.
// Copied from Relay (moonshots/relay apps/main/app/(main)/calls/_components/call-machine.ts, 2026-12-15) without the
// front-desk parts (nobody answers the ring by hand here: the agent always picks up, speaking as the business).
import type { JawafCallReady, JawafCallSetup } from "@/lib/jawaf/voice/types"

/**
 *   preparing -> asking -> ringing -> connecting -> live -> ended
 *       |           |                      |-> lost (cut off, no answer in time)
 *       |           |-> refused (no microphone)
 *       |-> unavailable (voice off, not set up, another call is open, could not start)
 */
export type CallPhase = "idle" | "preparing" | "asking" | "refused" | "ringing" | "connecting" | "live" | "ended" | "lost" | "unavailable"
export type MicProblem = "denied" | "missing" | "busy" | "unsupported"
export type EndedBy = "caller" | "agent" | "missed"
export type Speaker = "agent" | "caller"
export interface Caption { id: number; role: Speaker; text: string; at: number }

/** What the hang-up report saves (actions/jawaf-call.action.ts reportJawafCall). */
export interface CallReport { callId: string; interactionId: string | null; referenceId: string | null }

export interface CallState {
    phase: CallPhase
    /** The ready setup (agent, variables, the call row's id); null before it arrives or when there is no call. */
    setup: JawafCallReady | null
    businessName: string | null
    /** When the clock on the screen started: the ring, or the talking. */
    since: number | null
    /** The length of the talking, once it is over. */
    seconds: number
    interactionId: string | null
    referenceId: string | null
    speaker: Speaker
    muted: boolean
    offline: boolean
    captions: Caption[]
    micProblem: MicProblem | null
    endedBy: EndedBy | null
    /** Why there is no call: nothing to set right here, a call in another tab, or a fault worth another try. */
    unavailable: "not_set_up" | "other_call" | "error" | null
    message: string | null
    save: { status: "none" | "saving" | "saved" | "failed"; conversationId: string | null }
}

export type CallEvent =
    | { type: "START" }
    | { type: "READY"; setup: JawafCallSetup }
    | { type: "BUSY" }
    | { type: "MIC_OK"; at: number }
    | { type: "MIC_REFUSED"; problem: MicProblem }
    | { type: "RING_OUT" }
    | { type: "CONNECTED"; interactionId: string | null; referenceId: string | null; at: number }
    | { type: "SPEAKER"; who: Speaker }
    | { type: "CAPTION"; role: Speaker; text: string; at: number }
    | { type: "MUTE"; on: boolean }
    | { type: "NETWORK"; offline: boolean }
    | { type: "HANG_UP"; at: number }
    | { type: "AGENT_ENDED"; at: number }
    | { type: "LOST"; at: number; message?: string }
    | { type: "FAILED"; message: string; notSetUp?: boolean }
    | { type: "SAVING" }
    | { type: "SAVED"; conversationId: string | null }
    | { type: "SAVE_FAILED" }

export const IDLE: CallState = {
    phase: "idle", setup: null, businessName: null, since: null, seconds: 0, interactionId: null, referenceId: null, speaker: "agent",
    muted: false, offline: false, captions: [], micProblem: null, endedBy: null, unavailable: null, message: null,
    save: { status: "none", conversationId: null },
}

/** A short ring before the agent picks up, so the call feels like one. */
export const RING_SECONDS = 4

/** The phone is in use: nothing else may start, and the panel cannot be closed by accident. */
export const IN_CALL: ReadonlySet<CallPhase> = new Set(["ringing", "connecting", "live"])
/** Nothing is running any more. */
export const OVER: ReadonlySet<CallPhase> = new Set(["idle", "refused", "ended", "lost", "unavailable"])

const MAX_CAPTIONS = 600
const MAX_CAPTION = 4000
const MAX_TOTAL = 100_000
/** A line that grows while it is being said arrives again, longer. Past this pause it is a new line. */
const GROWING_MS = 4000

const length = (s: CallState, at: number) => (s.since === null ? 0 : Math.max(0, Math.round((at - s.since) / 1000)))

function addCaption(list: Caption[], e: { role: Speaker; text: string; at: number }): Caption[] {
    const text = e.text.trim().slice(0, MAX_CAPTION)
    if (!text) return list
    const last = list.at(-1)
    if (last && last.role === e.role && e.at - last.at < GROWING_MS && text.startsWith(last.text)) {
        return [...list.slice(0, -1), { ...last, text, at: e.at }]
    }
    if (list.length >= MAX_CAPTIONS || list.reduce((n, c) => n + c.text.length, text.length) > MAX_TOTAL) return list
    return [...list, { id: (last?.id ?? 0) + 1, role: e.role, text, at: e.at }]
}

/** An event that means nothing in this phase (a late timer, a second press) returns the SAME state. */
export function callReducer(s: CallState, e: CallEvent): CallState {
    switch (e.type) {
        case "START":
            return OVER.has(s.phase) ? { ...IDLE, phase: "preparing", businessName: s.businessName } : s
        case "READY":
            if (s.phase !== "preparing") return s
            return e.setup.ready
                ? { ...s, phase: "asking", setup: e.setup, businessName: e.setup.businessName }
                : { ...s, phase: "unavailable", businessName: e.setup.businessName, unavailable: "not_set_up", message: e.setup.notReady }
        case "BUSY":
            return s.phase === "preparing" ? { ...s, phase: "unavailable", unavailable: "other_call" } : s
        case "MIC_OK":
            return s.phase === "asking" ? { ...s, phase: "ringing", since: e.at } : s
        case "MIC_REFUSED":
            return s.phase === "asking" ? { ...s, phase: "refused", micProblem: e.problem } : s
        case "RING_OUT":
            return s.phase === "ringing" ? { ...s, phase: "connecting", since: null } : s
        case "CONNECTED":
            return s.phase === "connecting"
                ? { ...s, phase: "live", since: e.at, interactionId: e.interactionId, referenceId: e.referenceId }
                : s
        case "SPEAKER":
            return s.phase === "live" && s.speaker !== e.who ? { ...s, speaker: e.who } : s
        case "CAPTION": {
            if (s.phase !== "live") return s
            const captions = addCaption(s.captions, e)
            return captions === s.captions ? s : { ...s, captions }
        }
        case "MUTE":
            return s.phase === "live" && s.muted !== e.on ? { ...s, muted: e.on } : s
        case "NETWORK":
            return s.phase === "live" && s.offline !== e.offline ? { ...s, offline: e.offline } : s
        case "HANG_UP":
            switch (s.phase) {
                case "preparing": case "asking": return { ...IDLE, businessName: s.businessName }
                // The agent had not said a word yet.
                case "ringing": case "connecting": return { ...s, phase: "ended", since: null, endedBy: "missed" }
                case "live": return { ...s, phase: "ended", endedBy: "caller", seconds: length(s, e.at) }
                default: return s
            }
        case "AGENT_ENDED":
            return s.phase === "live" ? { ...s, phase: "ended", endedBy: "agent", seconds: length(s, e.at) } : s
        case "LOST":
            if (s.phase === "connecting") return { ...s, phase: "lost", message: e.message ?? null }
            return s.phase === "live" ? { ...s, phase: "lost", seconds: length(s, e.at), message: e.message ?? null } : s
        case "FAILED":
            if (s.phase === "preparing" || (s.phase === "connecting" && e.notSetUp)) {
                return { ...s, phase: "unavailable", unavailable: e.notSetUp ? "not_set_up" : "error", message: e.message }
            }
            return s.phase === "connecting" ? { ...s, phase: "lost", message: e.message } : s
        case "SAVING":
            return OVER.has(s.phase) && s.save.status !== "saving" ? { ...s, save: { status: "saving", conversationId: null } } : s
        case "SAVED":
            return s.save.status === "saving" ? { ...s, save: { status: "saved", conversationId: e.conversationId } } : s
        case "SAVE_FAILED":
            return s.save.status === "saving" ? { ...s, save: { status: "failed", conversationId: null } } : s
    }
}

/**
 * The hang-up report for a call that is over. Null = there is no call row to close (no setup, or the call is still
 * running). Every set-up call is reported once it is over, answered or not, so its row never stays "in progress".
 */
export function reportFor(s: CallState): CallReport | null {
    if (!s.setup || !OVER.has(s.phase) || s.phase === "idle") return null
    return { callId: s.setup.callId, interactionId: s.interactionId, referenceId: s.referenceId }
}

/** The SDK throws one long string with our proxy's JSON inside it. This gets the sentence back out. */
export function readStartError(raw: string): { message: string; notSetUp: boolean } {
    const fallback = { message: "The call could not connect. Try again in a moment.", notSetUp: false }
    const from = raw.indexOf("{")
    if (from < 0) return fallback
    try {
        const body: unknown = JSON.parse(raw.slice(from, raw.lastIndexOf("}") + 1))
        if (!body || typeof body !== "object" || !("error" in body) || typeof body.error !== "string") return fallback
        return { message: body.error, notSetUp: "code" in body && body.code === "not_set_up" }
    } catch {
        return fallback
    }
}

/** What a screen reader hears when the call moves on. Captions are not announced: they would talk over the call. */
export function announcement(s: CallState): string {
    const name = s.businessName ?? "The business"
    switch (s.phase) {
        case "idle": return ""
        case "preparing": return "Starting the call."
        case "asking": return "Allow the microphone to start the call."
        case "refused": return "The call did not start. The microphone is not available."
        case "ringing": return `Calling ${name}.`
        case "connecting": return `${name} is picking up.`
        case "live": return s.offline ? "No internet. Waiting for it to come back." : s.muted ? "You are muted." : `You are talking to ${name}.`
        case "ended": return s.endedBy === "missed" ? "You hung up before an answer." : "The call has ended."
        case "lost": return "The call was cut off."
        case "unavailable": return s.unavailable === "other_call" ? "A call is already open in another tab." : s.message ?? "The call could not start."
    }
}
