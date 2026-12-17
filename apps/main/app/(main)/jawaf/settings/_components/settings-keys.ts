/**
 * Query keys for Settings > Voice and Settings > Bookings, in the `["jawaf", <name>, botId]` shape of
 * components/jawaf/keys.ts (kept here while other pages are being edited; move them into JAWAF_KEYS when that file is
 * free). `JAWAF_ROOT` invalidation still reaches them.
 */
export const SETTINGS_KEYS = {
    voice: (botId: string) => ["jawaf", "voice-settings", botId] as const,
    bookingSetup: (botId: string) => ["jawaf", "booking-setup", botId] as const,
}

/** "Rs 1,500" / "Rs 1,500.50" from paisa (integer minor units). Fixed locale, so server and browser print the same. */
export function formatRupees(minor: number): string {
    const rupees = minor / 100
    return `Rs ${rupees.toLocaleString("en-IN", { minimumFractionDigits: minor % 100 ? 2 : 0, maximumFractionDigits: 2 })}`
}

/** "12 Dec 2026" from YYYY-MM-DD, read as a calendar day (no time zone shift). */
export function formatDay(ymd: string): string {
    const [y = 1970, m = 1, d = 1] = ymd.split("-").map(Number)
    return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, d)))
}

export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"] as const
