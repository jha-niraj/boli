import type { JawafChannel, JawafContactStatus, JawafIntent, JawafScript } from "@repo/boli/jawaf"
import type { JawafAnswerSource } from "@repo/jawaf/types"
import type { JawafCallBrief, JawafCallTotals } from "./jawaf-call"

/**
 * Jawaf > Conversations and Contacts (plan/repo/polish/jawaf-complete-round.md task B). Plain data: dates are ISO
 * strings, a follow-up day is a Nepal `YYYY-MM-DD`.
 */

/** A conversation's figures for the band: one row per channel, the page sums the channels it shows. */
export interface JawafInboxTotals {
    channel: JawafChannel
    conversations: number
    replies: number
    answered: number
    notFound: number
    thumbsDown: number
    contacts: number
}

export interface JawafConversationRow {
    id: string
    channel: JawafChannel
    script: JawafScript | null
    firstQuestion: string | null
    /** The name the visitor left, when they left one. */
    visitorName: string | null
    questions: number
    notFound: number
    thumbsUp: number
    thumbsDown: number
    contactCaptured: boolean
    handledAt: string | null
    startedAt: string
    lastAt: string
    /** Set for a voice call (channel `call`): who called, how long, how it ended. */
    call: JawafCallBrief | null
}

export interface JawafConversationsData {
    windowDays: number
    /** More than the cap in the window: only the newest are listed (the band still counts all). */
    capped: boolean
    rows: JawafConversationRow[]
    totals: JawafInboxTotals[]
    /** Voice calls started in the same window (saved or not), for the band. */
    calls: JawafCallTotals
}

export interface JawafTranscriptMessage {
    id: string
    role: "user" | "assistant"
    text: string
    status: string | null
    script: string | null
    rating: number | null
    ratingReason: string | null
    latencyMs: number | null
    sources: JawafAnswerSource[]
    createdAt: string
}

export interface JawafLabelledField {
    key: string
    label: string
    value: string
}

export interface JawafTranscriptContact {
    id: string
    fields: JawafLabelledField[]
    status: JawafContactStatus
    createdAt: string
}

export interface JawafTranscript {
    id: string
    channel: JawafChannel
    pageUrl: string | null
    script: JawafScript | null
    startedAt: string
    lastAt: string
    handledAt: string | null
    handledByName: string | null
    messages: JawafTranscriptMessage[]
    contacts: JawafTranscriptContact[]
}

export interface JawafMemberOption {
    id: string
    name: string
    email: string
}

export interface JawafContactRow {
    id: string
    conversationId: string | null
    /** Every field the visitor left, labelled with the bot's own labels (custom fields included). */
    fields: JawafLabelledField[]
    name: string | null
    phone: string | null
    email: string | null
    status: JawafContactStatus
    notes: string
    /** Nepal day, `YYYY-MM-DD`. */
    followUpDay: string | null
    assignedToId: string | null
    assignedToName: string | null
    summary: string | null
    intent: JawafIntent | null
    channel: JawafChannel
    createdAt: string
    updatedAt: string
}

export interface JawafContactsData {
    rows: JawafContactRow[]
    /** More contacts than the list shows: the newest are listed; the CSV export holds them all. */
    capped: boolean
    /** Workspace members with Jawaf access, for "Assign to". */
    members: JawafMemberOption[]
    /** Today in Nepal (`YYYY-MM-DD`), worked out on the server so the band never differs from the browser's. */
    today: string
}

export interface JawafCsvFile {
    filename: string
    csv: string
    rows: number
}
