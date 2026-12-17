import { z } from "zod"
import { JAWAF_BOOKING_STATUSES, type JawafBookingStatus } from "@repo/boli/jawaf"

/** Inputs of actions/jawaf-bookings.action.ts (Jawaf > Bookings). Browser-safe. */

/** How far ahead a time can be booked (on a call, on the page and by Kura). */
export const JAWAF_BOOK_AHEAD_DAYS = 60
/** The most bookings one list shows. */
export const JAWAF_BOOKINGS_LIST_MAX = 500
export const JAWAF_BOOKING_NOTE_MAX = 1000
export const JAWAF_BOOKING_NAME_MAX = 120

/**
 * The status changes a person (or Kura) may make. Done and Did not come only once the time has started; back to
 * Confirmed from a closed booking takes the time again, so it is refused when someone else has it now.
 */
export const JAWAF_BOOKING_MOVES: Record<JawafBookingStatus, readonly JawafBookingStatus[]> = {
    held: ["confirmed", "cancelled", "done", "no_show"],
    confirmed: ["cancelled", "done", "no_show"],
    cancelled: ["confirmed"],
    done: ["no_show", "confirmed"],
    no_show: ["done", "confirmed"],
}

const id = z.string().trim().min(1).max(100)
const day = z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a day.")
const time = z.string().trim().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Pick a free time.")

export const JAWAF_BOOKINGS_TABS = ["today", "tomorrow", "week", "upcoming"] as const

export const jawafBookingsListSchema = z.object({ botId: id, tab: z.enum(JAWAF_BOOKINGS_TABS) })
export type JawafBookingsListInput = z.infer<typeof jawafBookingsListSchema>

export const jawafFreeTimesSchema = z.object({ botId: id, serviceId: id, day, movingId: id.optional() })
export type JawafFreeTimesInput = z.infer<typeof jawafFreeTimesSchema>

export const jawafAddBookingSchema = z.object({
    botId: id,
    serviceId: z.string().trim().min(1, "Pick a service.").max(100),
    day,
    time,
    name: z.string().trim().min(1, "Enter the name.").max(JAWAF_BOOKING_NAME_MAX),
    phone: z.string().trim().min(1, "Enter a mobile number.").max(40),
    note: z.string().trim().max(JAWAF_BOOKING_NOTE_MAX).default(""),
})
export type JawafAddBookingInput = z.input<typeof jawafAddBookingSchema>

export const jawafBookingStatusSchema = z.object({ botId: id, id, from: z.enum(JAWAF_BOOKING_STATUSES), to: z.enum(JAWAF_BOOKING_STATUSES) })
export type JawafBookingStatusInput = z.infer<typeof jawafBookingStatusSchema>

export const jawafMoveBookingSchema = z.object({ botId: id, id, day, time })
export type JawafMoveBookingInput = z.infer<typeof jawafMoveBookingSchema>
