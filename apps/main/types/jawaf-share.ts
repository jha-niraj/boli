/**
 * Jawaf Share (plan/repo/polish/jawaf-complete-round.md task A): what a bot needs before it may go live, and the
 * Share page's view of the bot. Going live needs at least one source read (a website page or a file) AND the About
 * fact section approved (owner decision, 2026-12-03).
 */
export interface JawafGoLiveCheck {
    /** Website pages and files whose text was read (jawaf_page rows with read_status 'read'). */
    sourcesRead: number
    /** An About fact section exists and is approved. */
    aboutApproved: boolean
    /** An About section exists but still waits for approval (the checklist says "waiting for you"). */
    aboutDrafted: boolean
    /** Both conditions met. */
    ready: boolean
}

export interface JawafShareState {
    botId: string
    name: string
    slug: string
    status: "draft" | "live"
    /** Paused by the Boli team: the public page shows "paused" whatever the status. */
    paused: boolean
    check: JawafGoLiveCheck
    /** Websites allowed to show the chat bubble (hosts; lib/jawaf/widget-sites.ts). The setup website until edited. */
    widgetSites: string[]
}
