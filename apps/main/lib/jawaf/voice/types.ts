/**
 * The voice call contract between the server (lib/jawaf/voice/setup.ts, actions/jawaf-voice.action.ts) and the
 * browser (components/jawaf/call/*). Browser-safe: types only, no server imports.
 */
import type { JawafBookingMode, JawafCallSource } from "@repo/boli/jawaf"

/** Which Sarvam agent answers. Never the key: the proxy adds that on the server. */
export interface JawafCallAgent {
    orgId: string
    workspaceId: string
    appId: string
    /** The SDK's user identifier: `member-<userId>` or `visitor-<visitorId>`. */
    callerId: string
}

/** The agent's input variables (packages/jawaf/src/voice/agent.md), sent as the SDK's `agent_variables`. */
export interface JawafCallVariables {
    business_name: string
    business_facts: string
    bookings: "yes" | "no"
    booking_mode: JawafBookingMode
    call_token: string
}

/** The SDK's language names we use (its SarvamToolLanguageName values): Nepali text goes out in a Hindi voice. */
export type JawafCallLanguageName = "Hindi" | "English"

export interface JawafCallReady {
    ready: true
    /** The jawaf_call row this call writes to. The proxy and the hang-up report both name it. */
    callId: string
    businessName: string
    source: JawafCallSource
    agent: JawafCallAgent
    variables: JawafCallVariables
    /** The first thing the agent says (`initial_bot_message`). */
    greeting: string
    languageName: JawafCallLanguageName
}

/** No call: one sentence saying why (voice off, Sarvam not set up), shown as is. */
export interface JawafCallNotReady {
    ready: false
    businessName: string
    notReady: string
}

export type JawafCallSetup = JawafCallReady | JawafCallNotReady
