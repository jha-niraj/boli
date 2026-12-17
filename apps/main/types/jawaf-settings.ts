import type { JawafBookingMode, JawafResourceKind, JawafVoiceLanguage } from "@repo/boli/jawaf"

/** Jawaf Settings > Voice and Settings > Bookings (plan/main/jawaf/jawaf-voice.md tasks 9 and 10). Browser-safe. */

export interface JawafVoiceSettings {
    botId: string
    voiceEnabled: boolean
    voiceLanguage: JawafVoiceLanguage
    /** A Bulbul v3 speaker id; null = Sarvam's default. */
    voiceSpeaker: string | null
    /** The bot's own greeting; null = the default for the language. */
    voiceGreeting: string | null
    /** What the agent says first when no own greeting is set, per language (lib/jawaf/voice/setup.ts greetingFor). */
    defaultGreetings: Record<JawafVoiceLanguage, string>
    /** The fact sheet a call carries right now. */
    factSheet: { bytes: number; budget: number; truncated: boolean }
}

export interface JawafVoiceSample {
    /** MP3 as standard base64. */
    audioBase64: string
    contentType: "audio/mpeg"
}

/** One opening span in the business's own time, "HH:mm" 24h. */
export interface JawafHoursSpan {
    open: string
    close: string
}

/** One weekday (0 Sunday ... 6 Saturday); no spans = closed. */
export interface JawafHoursDay {
    weekday: number
    spans: JawafHoursSpan[]
}

export interface JawafServiceRow {
    id: string
    name: string
    minutes: number
    atOnce: number
    /** Paisa; null = no price. */
    priceMinor: number | null
    active: boolean
    sort: number
    /** Bookings ever made for it (then it is turned off, never deleted). */
    bookings: number
}

export interface JawafResourceRow {
    id: string
    name: string
    kind: JawafResourceKind
    active: boolean
    sort: number
    serviceIds: string[]
    /** Their own weekly hours; null = the business hours. */
    hours: JawafHoursDay[] | null
    bookings: number
}

export interface JawafClosureRow {
    id: string
    /** YYYY-MM-DD, inclusive. */
    startsOn: string
    endsOn: string
    reason: string
    /** Null = the whole business. */
    resourceId: string | null
}

export interface JawafBookingSetup {
    botId: string
    bookingsEnabled: boolean
    bookingMode: JawafBookingMode
    services: JawafServiceRow[]
    resources: JawafResourceRow[]
    /** The business's weekly hours, all seven days in order. */
    hours: JawafHoursDay[]
    /** Days off that have not ended yet (Nepal date), soonest first. */
    closures: JawafClosureRow[]
}
