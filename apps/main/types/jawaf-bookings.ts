import type { JawafBookingCreator, JawafBookingMode, JawafBookingStatus, JawafResourceKind } from "@repo/boli/jawaf"

/** Jawaf > Bookings (plan/main/jawaf/jawaf-voice.md task 10). Browser-safe shapes; instants are ISO strings. */

/** The page's tabs: Nepal today, tomorrow, the 7 days from today, every live booking from now on. */
export type JawafBookingsTab = "today" | "tomorrow" | "week" | "upcoming"

export interface JawafBookingRow {
    id: string
    serviceId: string
    service: string
    resourceId: string | null
    resource: string | null
    resourceKind: JawafResourceKind | null
    startsAt: string
    endsAt: string
    /** Nepal date `YYYY-MM-DD` and time `HH:mm` of the start. */
    day: string
    time: string
    status: JawafBookingStatus
    name: string
    phone: string | null
    note: string
    createdBy: JawafBookingCreator
    createdAt: string
    contactId: string | null
    /** The call that made it (also found by Sarvam's id before the call row was linked). */
    callId: string | null
}

export interface JawafBookingStats {
    /** Live and done bookings starting today (Nepal). */
    today: number
    /** Held bookings still waiting for a yes, from now on. */
    held: number
    /** Live bookings in the 7 days from today. */
    week: number
}

export interface JawafBookingServiceOption { id: string; name: string; minutes: number; needsResource: boolean }

export interface JawafBookingsData {
    tab: JawafBookingsTab
    /** Nepal today, `YYYY-MM-DD`. */
    today: string
    rows: JawafBookingRow[]
    /** More than the list holds: the newest are cut. */
    capped: boolean
    stats: JawafBookingStats
    services: JawafBookingServiceOption[]
    bookingsEnabled: boolean
    bookingMode: JawafBookingMode
}

export interface JawafFreeTime {
    /** `HH:mm`, Nepal. */
    time: string
    resourceId: string | null
    resource: string | null
}

export interface JawafFreeTimes {
    day: string
    times: JawafFreeTime[]
    /** Why there is nothing (closed, fully booked ...) when `times` is empty. */
    note: string | null
}
