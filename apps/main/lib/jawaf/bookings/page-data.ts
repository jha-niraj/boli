import "server-only"
import { JAWAF_LIVE_BOOKING_STATUSES, type JawafBookingMode } from "@repo/boli/jawaf"
import type { BotRow } from "@/lib/jawaf/bots"
import type { JawafBookingsData, JawafBookingsTab } from "@/types/jawaf-bookings"
import { bookingStats, listBookings, loadBookingSetup } from "./engine"
import { addDays, nepalDate } from "./nepal-time"
import { needsResource } from "./slots"

/** Jawaf > Bookings for one bot and tab: the list, the band's counts and the services for "Add booking" (one wave). */
export async function readBookingsPage(bot: BotRow, tab: JawafBookingsTab, now = new Date()): Promise<JawafBookingsData> {
    const today = nepalDate(now)
    const range = tab === "today" ? { from: today, to: today }
        : tab === "tomorrow" ? { from: addDays(today, 1), to: addDays(today, 1) }
            : tab === "week" ? { from: today, to: addDays(today, 6) }
                : { upcoming: true, statuses: JAWAF_LIVE_BOOKING_STATUSES }
    const [list, stats, setup] = await Promise.all([
        listBookings({ workspaceId: bot.workspaceId, botId: bot.id, ...range }),
        bookingStats(bot.workspaceId, bot.id, now),
        loadBookingSetup(bot.workspaceId, bot.id, today),
    ])
    return {
        tab,
        today,
        rows: list.rows,
        capped: list.capped,
        stats,
        services: setup.services.filter((s) => s.active).map((s) => ({ id: s.id, name: s.name, minutes: s.minutes, needsResource: needsResource(s) })),
        bookingsEnabled: bot.bookingsEnabled,
        bookingMode: (bot.bookingMode === "direct" ? "direct" : "hold") satisfies JawafBookingMode,
    }
}
