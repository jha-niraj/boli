import 'server-only'
import { AppError } from '@repo/errors'
import { freeTimes, getBooking, moveBooking as engineMove, setBookingStatus as engineSetStatus } from '@/lib/jawaf/bookings/engine'
import { nepalDate, nepalMinutes, toInstant } from '@/lib/jawaf/bookings/nepal-time'

/**
 * Kura's bridge to the booking functions (plan/main/kura/kura-tools.md tasks 5 and 6). Kura never writes a booking row
 * itself: a confirm / cancel / done / no-show / move runs through the SAME functions the Bookings page uses, which own
 * the rules (staff and rooms never overlap, walk-in limits, held times).
 *
 * Connected by the lead (2026-12-17). Was: connect these three to apps/main/lib/jawaf/bookings/** once that lands (another agent is writing it in
 * wave 3). The assumed API, as agreed:
 *   setBookingStatus({ workspaceId, botId, bookingId, status, actor }): Promise<{ ok: true } | { ok: false; message: string }>
 *   moveBooking({ workspaceId, botId, bookingId, startsAt: Date, actor }): same result
 *   freeTimes(...): the free starts for a booking's service on one Nepal day
 * Replace each body with the import + call (keep these signatures, so lib/ai/actions-jawaf.ts and the column's time form
 * need no change). Until then every call answers "not connected yet" and nothing changes.
 *
 * Seen in lib/jawaf/bookings/engine.ts on 2026-12-17 (still being written, may change): it differs from the assumed API -
 *   setBookingStatus({ workspaceId, botId, id, from, to, now? }): Promise<void>  (throws; needs the current status as `from`:
 *     read it with getBooking(workspaceId, botId, id))
 *   moveBooking({ workspaceId, botId, id, day: 'YYYY-MM-DD', minutes, now? }): Promise<BookedInfo>  (Nepal day + minutes
 *     after midnight: convert `startsAt` with nepal-time.ts)
 *   freeTimes(input: FreeTimesInput): Promise<JawafFreeTimes>
 * Wrap each in try/catch here and map an AppError's userMessage to `{ ok: false, message }`. The free times must come
 * back as ISO instants (`Date#toISOString()`): cards.ts `timeChoice` accepts only that format.
 */

export type BookingResult = { ok: true } | { ok: false; message: string }

/** Who pressed the card. */
export interface BookingActor {
    userId: string
    /** Where the change came from, for the booking's history. */
    via: 'kura'
}

/** The statuses Kura may set (held is set only by a call or the page). */
export type KuraBookingTarget = 'confirmed' | 'cancelled' | 'done' | 'no_show'

const said = (err: unknown, fallback: string): string => (err instanceof AppError ? err.userMessage : fallback)

export async function setBookingStatus(input: { workspaceId: string; botId: string; bookingId: string; status: KuraBookingTarget; actor: BookingActor }): Promise<BookingResult> {
    const row = await getBooking(input.workspaceId, input.botId, input.bookingId)
    if (!row) return { ok: false, message: 'That booking is no longer there.' }
    if (row.status === input.status) return { ok: true }
    try {
        // `from` = the status the card was built on, read again now: the engine refuses if it changed meanwhile.
        await engineSetStatus({ workspaceId: input.workspaceId, botId: input.botId, id: row.id, from: row.status, to: input.status })
        return { ok: true }
    } catch (err) {
        return { ok: false, message: said(err, 'That booking could not be changed. Try again on the Bookings page.') }
    }
}

export async function moveBooking(input: { workspaceId: string; botId: string; bookingId: string; startsAt: Date; actor: BookingActor }): Promise<BookingResult> {
    try {
        await engineMove({ workspaceId: input.workspaceId, botId: input.botId, id: input.bookingId, day: nepalDate(input.startsAt), minutes: nepalMinutes(input.startsAt) })
        return { ok: true }
    } catch (err) {
        return { ok: false, message: said(err, 'That booking could not be moved. Try again on the Bookings page.') }
    }
}

/**
 * The free starts for this booking's service on one Nepal day (`YYYY-MM-DD`), the booking's own time not counted as
 * taken. ISO instants, earliest first.
 */
export async function bookingFreeTimes(input: { workspaceId: string; botId: string; bookingId: string; day: string }): Promise<{ ok: true; times: string[] } | { ok: false; message: string }> {
    const row = await getBooking(input.workspaceId, input.botId, input.bookingId)
    if (!row) return { ok: false, message: 'That booking is no longer there.' }
    try {
        const free = await freeTimes({ workspaceId: input.workspaceId, botId: input.botId, serviceId: row.serviceId, day: input.day, exceptBookingId: row.id, resourceId: row.resourceId })
        if (!free.times.length) return { ok: false, message: free.note ?? 'No free time that day.' }
        const times = [...new Set(free.times.map((t) => toInstant(free.day, Number(t.time.slice(0, 2)) * 60 + Number(t.time.slice(3, 5))).toISOString()))].sort()
        return { ok: true, times }
    } catch (err) {
        return { ok: false, message: said(err, 'Free times could not be read. Try again.') }
    }
}
