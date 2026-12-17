// THE free-time finder (Relay's slots.ts made general). The in-call tools, the Bookings page and Kura all ask this
// file what is free, so they can never disagree. It only proposes: the database settles who gets a time (the
// `jawaf_booking_no_overlap` rule for staff and rooms, the guarded insert in engine.ts for the "at the same time" limit).
// A PLAIN module (no database), so the rules can be read and tested on their own.
//
// - Business hours: jawaf_hours rows with no resource; several rows on one weekday = a break between them.
// - A staff member's or room's own hours, when they have any rows at all, sit INSIDE the business's (no rows = the
//   business's hours). A closure of the business closes the day; a closure of a resource takes only that resource away.
// - A service linked to resources (jawaf_resource_service) is offered only with one of those, each never double-booked.
//   A service with no links takes no resource and may be booked up to `at_once` times over the same minutes.
// - A start fits inside one open span, sits on the service's grid from the span's start, and is still ahead.
import { toInstant, weekdayOf } from "./nepal-time"

export interface SetupService { id: string; name: string; minutes: number; atOnce: number; priceMinor: number | null; active: boolean; resourceIds: string[] }
export interface SetupResource { id: string; name: string; kind: string; active: boolean }
export interface SetupHours { resourceId: string | null; weekday: number; openMinute: number; closeMinute: number }
export interface SetupClosure { resourceId: string | null; startsOn: string; endsOn: string; reason: string }
export interface BookingSetup { services: SetupService[]; resources: SetupResource[]; hours: SetupHours[]; closures: SetupClosure[] }

/** A live booking, as the finder needs it. Instants in ms. */
export interface BusySpan { id: string; serviceId: string; resourceId: string | null; start: number; end: number; interactionId: string | null; phone: string | null; name: string; status: string }

export interface Span { start: number; end: number }
/** One free start: minutes since midnight, and the resource it would take (null for a service that takes none). */
export interface Offer { minutes: number; resourceId: string | null }

/** The step between offered starts: the service's length in quarter hours, at least 15 and at most 60 minutes. */
export const gridMinutes = (serviceMinutes: number): number => Math.min(60, Math.max(15, Math.round(serviceMinutes / 15) * 15))

export const closureOn = (setup: BookingSetup, date: string, resourceId: string | null): SetupClosure | undefined =>
    setup.closures.find((c) => c.resourceId === resourceId && c.startsOn <= date && c.endsOn >= date)

export const hasHours = (setup: BookingSetup): boolean => setup.hours.some((h) => h.resourceId === null)

/** When the business is open that day (none on a closure or a weekday without hours). */
export function businessSpans(setup: BookingSetup, date: string): Span[] {
    if (closureOn(setup, date, null)) return []
    const wd = weekdayOf(date)
    return setup.hours.filter((h) => h.resourceId === null && h.weekday === wd).map((h) => ({ start: h.openMinute, end: h.closeMinute })).sort((a, b) => a.start - b.start)
}

/** When this staff member or room works that day: their own hours inside the business's. */
export function resourceSpans(setup: BookingSetup, resourceId: string, date: string): Span[] {
    const business = businessSpans(setup, date)
    if (!business.length || closureOn(setup, date, resourceId)) return []
    const own = setup.hours.filter((h) => h.resourceId === resourceId)
    if (!own.length) return business
    const wd = weekdayOf(date)
    const out: Span[] = []
    for (const a of business) for (const b of own.filter((h) => h.weekday === wd)) {
        const start = Math.max(a.start, b.openMinute)
        const end = Math.min(a.end, b.closeMinute)
        if (start < end) out.push({ start, end })
    }
    return out.sort((x, y) => x.start - y.start)
}

/** The active resources that can do this service ([] = the service takes none). */
export const resourcesFor = (setup: BookingSetup, service: SetupService): SetupResource[] =>
    setup.resources.filter((r) => r.active && service.resourceIds.includes(r.id))

/** True when the service needs a staff member or a room (it has links, even if all of them are inactive). */
export const needsResource = (service: SetupService): boolean => service.resourceIds.length > 0

export interface FreeOptions {
    now: Date
    /** A booking being moved: it does not block itself and keeps its own length. */
    exceptId?: string
    minutes?: number
    /** Only this resource. */
    resourceId?: string | null
}

/**
 * Every free start of the day once, in order; two resources free at one time = the first of them (business order).
 * `busy` are the live bookings touching that day.
 */
export function freeOffers(setup: BookingSetup, service: SetupService, date: string, busy: BusySpan[], opts: FreeOptions): Offer[] {
    const length = opts.minutes ?? service.minutes
    const step = gridMinutes(service.minutes)
    const now = opts.now.getTime()
    const others = busy.filter((b) => b.id !== opts.exceptId)
    const starts = (spans: Span[], free: (start: number, end: number) => boolean): number[] => {
        const out: number[] = []
        for (const span of spans) {
            for (let t = span.start; t + length <= span.end; t += step) {
                const start = toInstant(date, t).getTime()
                const end = start + length * 60_000
                if (start > now && free(start, end)) out.push(t)
            }
        }
        return out
    }
    const byTime = new Map<number, Offer>()
    if (needsResource(service)) {
        const list = resourcesFor(setup, service).filter((r) => opts.resourceId == null || r.id === opts.resourceId)
        for (const r of list) {
            const mine = others.filter((b) => b.resourceId === r.id)
            for (const t of starts(resourceSpans(setup, r.id, date), (s, e) => !mine.some((b) => b.start < e && b.end > s))) {
                if (!byTime.has(t)) byTime.set(t, { minutes: t, resourceId: r.id })
            }
        }
    } else {
        const same = others.filter((b) => b.resourceId === null && b.serviceId === service.id)
        for (const t of starts(businessSpans(setup, date), (s, e) => same.filter((b) => b.start < e && b.end > s).length < service.atOnce)) {
            byTime.set(t, { minutes: t, resourceId: null })
        }
    }
    return [...byTime.values()].sort((a, b) => a.minutes - b.minutes)
}

/** Every resource free at exactly this start (a busy one may be taken by the time we insert, so we keep the others). */
export function resourcesFreeAt(setup: BookingSetup, service: SetupService, date: string, minutes: number, busy: BusySpan[], opts: FreeOptions): (string | null)[] {
    if (!needsResource(service)) return freeOffers(setup, service, date, busy, opts).some((o) => o.minutes === minutes) ? [null] : []
    return resourcesFor(setup, service)
        .filter((r) => opts.resourceId == null || r.id === opts.resourceId)
        .filter((r) => freeOffers(setup, service, date, busy, { ...opts, resourceId: r.id }).some((o) => o.minutes === minutes))
        .map((r) => r.id)
}

export type NoTimeReason = "no_hours" | "closed" | "away" | "over" | "full"

/** Why a day has nothing free for this service. */
export function whyNone(setup: BookingSetup, service: SetupService, date: string, today: string, nowMinutes: number): NoTimeReason {
    if (!hasHours(setup)) return "no_hours"
    const business = businessSpans(setup, date)
    if (!business.length) return "closed"
    const spans = needsResource(service) ? resourcesFor(setup, service).flatMap((r) => resourceSpans(setup, r.id, date)) : business
    if (!spans.length) return "away"
    const last = Math.max(...spans.map((s) => s.end)) - service.minutes
    return date < today || (date === today && last <= nowMinutes) ? "over" : "full"
}
