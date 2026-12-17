import type { JawafCallReviewStatus, JawafCallSource, JawafCallStatus, JawafFollowUpStatus } from "@repo/boli/jawaf"

/**
 * Voice calls in Jawaf > Conversations (plan/main/jawaf/jawaf-voice.md task 8). Plain data: dates are ISO strings,
 * money is integer micro-credits.
 */

/** What a call row in the conversations list shows beside the usual columns. */
export interface JawafCallBrief {
    id: string
    source: JawafCallSource
    status: JawafCallStatus
    seconds: number | null
    /** The contact's name, when the caller is a known contact. */
    callerName: string | null
    callerPhone: string | null
    reviewStatus: JawafCallReviewStatus
}

/** Calls in the list's window, for the band. */
export interface JawafCallTotals {
    calls: number
    seconds: number
}

export interface JawafCallFollowUp {
    id: string
    text: string
    status: JawafFollowUpStatus
    doneAt: string | null
}

/** A question the agent could not answer: its reply is "not found", and "Add to knowledge" answers it. */
export interface JawafCallSuggestion {
    /** The agent's reply (what the Q&A sheet saves against). */
    messageId: string
    /** boli-chat's plain English question, else the caller's own words. */
    question: string
    /** The caller's own words (they become a phrasing). */
    asked: string
    /** An answer was already added from it. */
    added: boolean
}

export interface JawafCallCredits {
    sarvamMinutes: number
    sarvamCostMicro: number
    reviewInputTokens: number
    reviewOutputTokens: number
    reviewCostMicro: number
    creditsMicro: number
    charged: boolean
}

export interface JawafCallDetail {
    id: string
    conversationId: string | null
    source: JawafCallSource
    status: JawafCallStatus
    startedAt: string
    endedAt: string | null
    seconds: number | null
    callerName: string | null
    callerPhone: string | null
    contactId: string | null
    /** A short-lived signed link to the recording (never stored), or null when there is none yet. */
    recordingUrl: string | null
    review: {
        status: JawafCallReviewStatus
        summary: string | null
        error: string | null
        reviewedAt: string | null
    }
    followUps: JawafCallFollowUp[]
    suggestions: JawafCallSuggestion[]
    credits: JawafCallCredits
}
