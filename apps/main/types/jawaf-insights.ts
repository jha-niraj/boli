import type { JawafScript } from "@repo/boli/jawaf"

/** Jawaf > Insights and Your data (plan/repo/polish/jawaf-complete-round.md task E). Browser-safe types. */

export const JAWAF_INSIGHTS_WINDOWS = [7, 30, 90] as const
export type JawafInsightsWindow = (typeof JAWAF_INSIGHTS_WINDOWS)[number]

export function isInsightsWindow(v: unknown): v is JawafInsightsWindow {
    return typeof v === "number" && (JAWAF_INSIGHTS_WINDOWS as readonly number[]).includes(v)
}

/** One Nepal day of visitor activity (playground excluded). Days with nothing are zeros, filled in. */
export interface JawafInsightsDay {
    /** `YYYY-MM-DD`, Nepal time. */
    day: string
    conversations: number
    contacts: number
    answered: number
    notFound: number
    thumbsUp: number
    thumbsDown: number
}

export interface JawafInsightsTotals {
    conversations: number
    questions: number
    /** Replies that were answered or not found (errors and out-of-credit replies left out). */
    replies: number
    answered: number
    notFound: number
    thumbsUp: number
    thumbsDown: number
    contacts: number
}

export interface JawafScriptCount {
    /** null = the script was not recorded. */
    script: JawafScript | null
    count: number
}

/** Questions grouped by their normalised text (lower case, spaces collapsed, end punctuation dropped). */
export interface JawafTopQuestion {
    key: string
    /** The latest wording asked. */
    question: string
    asked: number
    /** Times it got a reply that was answered or not found. */
    replies: number
    answered: number
}

export interface JawafUnansweredQuestion {
    key: string
    question: string
    asked: number
    lastAskedAt: string
    /** The latest not-found reply (for "Add an answer": its question becomes a phrasing). */
    messageId: string
    conversationId: string
    /** An answer was already added from one of these replies. */
    answerAdded: boolean
}

export interface JawafInsightsData {
    windowDays: JawafInsightsWindow
    days: JawafInsightsDay[]
    totals: JawafInsightsTotals
    scripts: JawafScriptCount[]
    /** User questions per Nepal hour, 0-23. */
    hours: number[]
    topQuestions: JawafTopQuestion[]
    unanswered: JawafUnansweredQuestion[]
}

/** What is stored for one bot (Your data). */
export interface JawafDataSummary {
    pages: number
    files: number
    fileBytes: number
    facts: number
    qa: number
    notes: number
    chunks: number
    conversations: number
    messages: number
    contacts: number
    /** The first conversation's start, or null when there is none. */
    firstConversationAt: string | null
}

export interface JawafExportFile {
    filename: string
    json: string
    /** The export hit its cap (the newest rows were kept). */
    capped: boolean
}

export interface JawafDeleteResult {
    conversations: number
    contacts: number
}
