import { JAWAF_BOOKING_STATUS_LABELS, type JawafBookingCreator, type JawafBookingStatus } from "@repo/boli/jawaf"
import { StateBadge } from "@/components/jawaf/state-badge"
import type { JawafBookingsTab } from "@/types/jawaf-bookings"

/** Jawaf > Bookings: the page's copy, tabs, query keys and the status badge (shared by the page, sheets and skeleton). */

export const BOOKINGS_COPY = {
    title: "Bookings",
    description: "Times booked on calls and by your team.",
} as const

export const BOOKINGS_TABS: { value: JawafBookingsTab; label: string }[] = [
    { value: "today", label: "Today" },
    { value: "tomorrow", label: "Tomorrow" },
    { value: "week", label: "This week" },
    { value: "upcoming", label: "All upcoming" },
]

export const isBookingsTab = (v: unknown): v is JawafBookingsTab => BOOKINGS_TABS.some((t) => t.value === v)

/** `["jawaf", "bookings", botId, ...]`: every key carries the bot (JAWAF_ROOT drops them all on a bot switch). */
export const BOOKING_KEYS = {
    all: (botId: string) => ["jawaf", "bookings", botId] as const,
    list: (botId: string, tab: JawafBookingsTab) => ["jawaf", "bookings", botId, "list", tab] as const,
    free: (botId: string, serviceId: string, day: string, movingId: string) => ["jawaf", "bookings", botId, "free", serviceId, day, movingId] as const,
}

export const CREATOR_LABELS: Record<JawafBookingCreator, string> = { call: "Call", staff: "Your team", kura: "Kura" }

const STATUS_DOT: Record<JawafBookingStatus, "sky" | "amber" | "red" | "neutral"> = {
    held: "amber", confirmed: "sky", done: "neutral", cancelled: "neutral", no_show: "red",
}

export function BookingStatusBadge({ status }: { status: JawafBookingStatus }) {
    return <StateBadge dot={STATUS_DOT[status]}>{status === "held" ? "Waiting for you" : JAWAF_BOOKING_STATUS_LABELS[status]}</StateBadge>
}
