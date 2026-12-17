import "server-only"
import { and, asc, db, eq, gte, inArray, lt, gt, sql, type SQL } from "@repo/db"
import { jawafBooking, jawafClosure, jawafContact, jawafHours, jawafResource, jawafResourceService, jawafService } from "@repo/db/schema"
import {
    JAWAF_LIVE_BOOKING_STATUSES, JAWAF_RESOURCE_KINDS, type JawafBookingCreator, type JawafBookingStatus, type JawafResourceKind,
} from "@repo/boli/jawaf"
import { AppError } from "@repo/errors"
import { JAWAF_BOOK_AHEAD_DAYS, JAWAF_BOOKING_MOVES, JAWAF_BOOKINGS_LIST_MAX } from "@/schemas/jawaf-bookings"
import type { JawafBookingRow, JawafBookingStats, JawafFreeTimes } from "@/types/jawaf-bookings"
import { addDays, hhmm, nepalDate, nepalMinutes, sayDate, toInstant, type SayLanguage } from "./nepal-time"
import {
    freeOffers, needsResource, resourcesFreeAt, whyNone, type BookingSetup, type BusySpan, type NoTimeReason, type Offer, type SetupService,
} from "./slots"
import { PART_SPAN, type DayPart } from "./spoken-time"

/**
 * Bookings - the engine (plan/main/jawaf/jawaf-voice.md task 10). Reads and writes for the in-call tools, the Bookings
 * page and (later) Kura's change tools. Every function takes the workspace and bot ids (and who acts) from its caller
 * and filters by both; none reads a request or a session, so it is never exported from a 'use server' file.
 *
 * Two people (or two presses, or Sarvam asking twice) can never make two bookings of one time:
 * - a booking that takes a staff member or a room is settled by the database (`jawaf_booking_no_overlap`): the loser's
 *   insert fails with 23P01 and gets the next free times;
 * - a booking that takes none is ONE guarded insert: a transaction-scoped advisory lock per (bot, service), then an
 *   INSERT ... SELECT that writes only while fewer than `at_once` live bookings of that service overlap the time;
 * - either way the insert also refuses the same person at the same start of the same service ("already booked"), so
 *   a repeated request returns the first booking instead of a second one.
 * A move wins the new time in the same statement that gives up the old one.
 */

const LIVE = [...JAWAF_LIVE_BOOKING_STATUSES] as JawafBookingStatus[]
const liveList = sql.join(LIVE.map((s) => sql`${s}`), sql`, `)

// --- Setup and busy times -------------------------------------------------------------------------------------------

/** Services (with the resources that do them), staff and rooms, hours and closures of one bot, in one round trip. */
export async function loadBookingSetup(workspaceId: string, botId: string, today = nepalDate(new Date())): Promise<BookingSetup> {
    const [services, resources, links, hours, closures] = await db.batch([
        db.select({ id: jawafService.id, name: jawafService.name, minutes: jawafService.minutes, atOnce: jawafService.atOnce, priceMinor: jawafService.priceMinor, active: jawafService.active })
            .from(jawafService).where(and(eq(jawafService.workspaceId, workspaceId), eq(jawafService.botId, botId))).orderBy(asc(jawafService.sort), asc(jawafService.name)),
        db.select({ id: jawafResource.id, name: jawafResource.name, kind: jawafResource.kind, active: jawafResource.active })
            .from(jawafResource).where(and(eq(jawafResource.workspaceId, workspaceId), eq(jawafResource.botId, botId))).orderBy(asc(jawafResource.sort), asc(jawafResource.name)),
        db.select({ resourceId: jawafResourceService.resourceId, serviceId: jawafResourceService.serviceId })
            .from(jawafResourceService).where(and(eq(jawafResourceService.workspaceId, workspaceId), eq(jawafResourceService.botId, botId))),
        db.select({ resourceId: jawafHours.resourceId, weekday: jawafHours.weekday, openMinute: jawafHours.openMinute, closeMinute: jawafHours.closeMinute })
            .from(jawafHours).where(and(eq(jawafHours.workspaceId, workspaceId), eq(jawafHours.botId, botId))),
        db.select({ resourceId: jawafClosure.resourceId, startsOn: jawafClosure.startsOn, endsOn: jawafClosure.endsOn, reason: jawafClosure.reason })
            .from(jawafClosure).where(and(eq(jawafClosure.workspaceId, workspaceId), eq(jawafClosure.botId, botId), gte(jawafClosure.endsOn, addDays(today, -1)))),
    ])
    return {
        services: services.map((s) => ({ ...s, resourceIds: links.filter((l) => l.serviceId === s.id).map((l) => l.resourceId) })),
        resources,
        hours,
        closures,
    }
}

/** The live bookings touching the Nepal days `from` to `to` (both included). */
export async function loadBusy(workspaceId: string, botId: string, from: string, to: string): Promise<BusySpan[]> {
    const rows = await db
        .select({
            id: jawafBooking.id, serviceId: jawafBooking.serviceId, resourceId: jawafBooking.resourceId, startsAt: jawafBooking.startsAt, endsAt: jawafBooking.endsAt,
            interactionId: jawafBooking.interactionId, phone: jawafBooking.phone, name: jawafBooking.name, status: jawafBooking.status,
        })
        .from(jawafBooking)
        .where(and(
            eq(jawafBooking.workspaceId, workspaceId), eq(jawafBooking.botId, botId), inArray(jawafBooking.status, LIVE),
            lt(jawafBooking.startsAt, toInstant(addDays(to, 1), 0)), gt(jawafBooking.endsAt, toInstant(from, 0)),
        ))
    return rows.map(({ startsAt, endsAt, ...r }) => ({ ...r, start: startsAt.getTime(), end: endsAt.getTime() }))
}

const resourceName = (setup: BookingSetup, id: string | null): string | null => (id ? setup.resources.find((r) => r.id === id)?.name ?? null : null)

/** A sentence on why a day has nothing free. */
export function noTimeNote(setup: BookingSetup, service: SetupService, day: string, reason: NoTimeReason, lang: SayLanguage = "en"): string {
    const closed = setup.closures.find((c) => c.resourceId === null && c.startsOn <= day && c.endsOn >= day)
    const one = service.resourceIds.length === 1 ? resourceName(setup, service.resourceIds[0] ?? null) : null
    return {
        no_hours: "Opening hours are not set yet, so no time can be booked.",
        closed: `Closed on ${sayDate(day, lang)}${closed?.reason ? ` for ${closed.reason}` : ""}.`,
        away: one ? `${one} is not in on ${sayDate(day, lang)}.` : `Nobody who does ${service.name} is in on ${sayDate(day, lang)}.`,
        over: "No more times today.",
        full: `${sayDate(day, lang)} is fully booked for ${service.name}.`,
    }[reason]
}

export interface FreeTimesInput {
    workspaceId: string
    botId: string
    serviceId: string
    /** Nepal `YYYY-MM-DD`. */
    day: string
    /** Only morning / afternoon / evening starts. */
    part?: DayPart | null
    /** A booking being moved: it does not block itself and keeps its length. */
    exceptBookingId?: string
    /** Only this staff member or room. */
    resourceId?: string | null
    now?: Date
}

/** The free starts of one service on one day, each with the staff member or room it would take. */
export async function freeTimes(input: FreeTimesInput): Promise<JawafFreeTimes> {
    const now = input.now ?? new Date()
    const today = nepalDate(now)
    if (input.day < today) return { day: input.day, times: [], note: "That day has passed." }
    if (input.day > addDays(today, JAWAF_BOOK_AHEAD_DAYS)) return { day: input.day, times: [], note: `Bookings can be made up to ${JAWAF_BOOK_AHEAD_DAYS} days ahead.` }
    const [setup, busy, moving] = await Promise.all([
        loadBookingSetup(input.workspaceId, input.botId, today),
        loadBusy(input.workspaceId, input.botId, input.day, input.day),
        input.exceptBookingId ? getBooking(input.workspaceId, input.botId, input.exceptBookingId) : null,
    ])
    const service = setup.services.find((s) => s.id === input.serviceId && s.active)
    if (!service) return { day: input.day, times: [], note: "This service is not taking bookings." }
    const minutes = moving ? (Date.parse(moving.endsAt) - Date.parse(moving.startsAt)) / 60_000 : undefined
    let offers = freeOffers(setup, service, input.day, busy, { now, exceptId: input.exceptBookingId, minutes, resourceId: input.resourceId })
    if (input.part) {
        const [from, to] = PART_SPAN[input.part]
        offers = offers.filter((o) => o.minutes >= from && o.minutes < to)
    }
    const times = offers.map((o) => ({ time: hhmm(o.minutes), resourceId: o.resourceId, resource: resourceName(setup, o.resourceId) }))
    const note = times.length ? null : noTimeNote(setup, service, input.day, whyNone(setup, service, input.day, today, nepalMinutes(now)))
    return { day: input.day, times, note }
}

// --- Contacts -------------------------------------------------------------------------------------------------------

/**
 * The bot's newest contact with this number (the way calls find a caller again), its name filled in when it had none.
 * `create`: none yet -> a new contact (channel `call`); otherwise null. Returns the contact id.
 */
export async function linkContactByPhone(p: { workspaceId: string; botId: string; phone: string; name?: string; interest?: string; create: boolean; conversationId?: string | null }): Promise<string | null> {
    const [known] = await db.select({ id: jawafContact.id, name: sql<string | null>`${jawafContact.fields}->>'name'` }).from(jawafContact)
        .where(and(eq(jawafContact.workspaceId, p.workspaceId), eq(jawafContact.botId, p.botId), sql`${jawafContact.fields}->>'phone' = ${p.phone}`))
        .orderBy(sql`${jawafContact.createdAt} desc`).limit(1)
    if (known) {
        if (!known.name && p.name) {
            await db.update(jawafContact).set({ fields: sql`${jawafContact.fields} || ${JSON.stringify({ name: p.name })}::jsonb`, updatedAt: new Date() })
                .where(and(eq(jawafContact.id, known.id), eq(jawafContact.workspaceId, p.workspaceId)))
        }
        return known.id
    }
    if (!p.create) return null
    const fields: Record<string, string> = { phone: p.phone }
    if (p.name) fields.name = p.name
    if (p.interest) fields.interest = p.interest
    const [row] = await db.insert(jawafContact).values({ workspaceId: p.workspaceId, botId: p.botId, conversationId: p.conversationId ?? null, fields, channel: "call" }).returning({ id: jawafContact.id })
    return row?.id ?? null
}

// --- Writes ---------------------------------------------------------------------------------------------------------

/** The database refused: a staff member's or room's time is taken (exclusion 23P01) or the same start (unique 23505). */
function isTaken(err: unknown): boolean {
    for (let e = err, i = 0; e && typeof e === "object" && i < 6; e = (e as { cause?: unknown }).cause, i++) {
        const code = (e as { code?: unknown }).code
        if (code === "23P01" || code === "23505") return true
    }
    return false
}

const rowsOf = (res: unknown): Record<string, unknown>[] => ((res as { rows?: unknown[] } | null)?.rows ?? []) as Record<string, unknown>[]
const ts = (d: Date) => sql`${d.toISOString()}::timestamp`
/** One lock per bot + service for the length of the batch's transaction: the count below then sees every committed row. */
const lockFor = (botId: string, serviceId: string) => sql`select pg_advisory_xact_lock(hashtextextended(${`${botId}:${serviceId}`}, 0))`

/** Fewer than `at_once` live bookings of a resource-less service overlap [start, end) - or a resource is taken (the database decides). */
const roomFor = (p: { workspaceId: string; botId: string; serviceId: string; resourceId: string | null; start: Date; end: Date; exceptId?: string }): SQL => sql`(
    ${p.resourceId}::text is not null or (
        select count(*) from jawaf_booking b
        where b.bot_id = ${p.botId} and b.service_id = ${p.serviceId} and b.resource_id is null and b.status in (${liveList})
          and b.starts_at < ${ts(p.end)} and b.ends_at > ${ts(p.start)} ${p.exceptId ? sql`and b.id <> ${p.exceptId}` : sql``}
    ) < (select s.at_once from jawaf_service s where s.id = ${p.serviceId} and s.bot_id = ${p.botId} and s.workspace_id = ${p.workspaceId})
)`

export interface BookingActor {
    by: JawafBookingCreator
    userId?: string | null
    callId?: string | null
    interactionId?: string | null
}

export interface NewBooking {
    workspaceId: string
    botId: string
    serviceId: string
    /** Nepal `YYYY-MM-DD` and minutes since midnight. */
    day: string
    minutes: number
    name: string
    phone: string | null
    note?: string
    /** undefined = whichever capable staff member or room is free; a value = only that one. */
    resourceId?: string | null
    contactId?: string | null
    actor: BookingActor
}

export interface BookedInfo {
    id: string
    status: JawafBookingStatus
    serviceId: string
    service: string
    resourceId: string | null
    resource: string | null
    start: Date
    end: Date
}

export type BookResult =
    | { ok: true; booking: BookedInfo; /** It was already there: the same person, time and service (a repeated request). */ already: boolean }
    | { ok: false; reason: "unknown_service" | "past" | "too_far" | "not_free" | "taken"; note: string; setup: BookingSetup | null; busy: BusySpan[] }

/** Words are compared loosely: case, spaces and punctuation do not matter. */
const sameName = (a: string, b: string) => a.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "") === b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "")

function findSame(busy: BusySpan[], b: { serviceId: string; start: number; name: string; phone: string | null; interactionId?: string | null }): BusySpan | undefined {
    return busy.find((x) => x.serviceId === b.serviceId && x.start === b.start && sameName(x.name, b.name)
        && ((b.interactionId && x.interactionId === b.interactionId) || (x.phone ?? "") === (b.phone ?? "")))
}

async function createBooking(b: NewBooking, status: "held" | "confirmed", now = new Date()): Promise<BookResult> {
    const today = nepalDate(now)
    const [setup, busy0] = await Promise.all([loadBookingSetup(b.workspaceId, b.botId, today), loadBusy(b.workspaceId, b.botId, b.day, b.day)])
    const fail = (reason: Exclude<BookResult, { ok: true }>["reason"], note: string, busy = busy0): BookResult => ({ ok: false, reason, note, setup, busy })
    const service = setup.services.find((s) => s.id === b.serviceId && s.active)
    if (!service) return fail("unknown_service", "This service is not taking bookings.")
    if (b.day < today) return fail("past", "That day has passed.")
    if (b.day > addDays(today, JAWAF_BOOK_AHEAD_DAYS)) return fail("too_far", `Bookings can be made up to ${JAWAF_BOOK_AHEAD_DAYS} days ahead.`)
    const start = toInstant(b.day, b.minutes)
    const end = new Date(start.getTime() + service.minutes * 60_000)
    const name = b.name.trim().slice(0, 120)
    const info = (id: string, st: JawafBookingStatus, resourceId: string | null): BookedInfo => ({
        id, status: st, serviceId: service.id, service: service.name, resourceId, resource: resourceName(setup, resourceId), start, end,
    })
    const same = (busy: BusySpan[]) => findSame(busy, { serviceId: service.id, start: start.getTime(), name, phone: b.phone, interactionId: b.actor.interactionId })

    const before = same(busy0)
    if (before) return { ok: true, booking: info(before.id, before.status as JawafBookingStatus, before.resourceId), already: true }
    const candidates = resourcesFreeAt(setup, service, b.day, b.minutes, busy0, { now, resourceId: b.resourceId })
    if (!candidates.length) {
        const free = freeOffers(setup, service, b.day, busy0, { now, resourceId: b.resourceId })
        return fail("not_free", free.length ? "That time is not free." : noTimeNote(setup, service, b.day, whyNone(setup, service, b.day, today, nepalMinutes(now))))
    }

    const contactId = b.contactId ?? (b.phone ? await linkContactByPhone({ workspaceId: b.workspaceId, botId: b.botId, phone: b.phone, name, interest: service.name, create: b.actor.by === "call" }) : null)
    for (const resourceId of candidates.slice(0, 3)) {
        const id = crypto.randomUUID()
        try {
            const [, res] = await db.batch([
                db.execute(lockFor(b.botId, service.id)),
                db.execute(sql`
                    insert into jawaf_booking (id, workspace_id, bot_id, service_id, resource_id, contact_id, call_id, interaction_id, starts_at, ends_at, status, name, phone, note, created_by, created_by_user_id)
                    select ${id}, ${b.workspaceId}, ${b.botId}, ${service.id}, ${resourceId}, ${contactId}, ${b.actor.callId ?? null}, ${b.actor.interactionId ?? null},
                           ${ts(start)}, ${ts(end)}, ${status}, ${name}, ${b.phone}, ${(b.note ?? "").trim().slice(0, 1000)}, ${b.actor.by}, ${b.actor.userId ?? null}
                    where not exists (
                        select 1 from jawaf_booking d
                        where d.bot_id = ${b.botId} and d.service_id = ${service.id} and d.starts_at = ${ts(start)} and d.status in (${liveList})
                          and lower(regexp_replace(d.name, '[^[:alnum:]]+', '', 'g')) = lower(regexp_replace(${name}, '[^[:alnum:]]+', '', 'g'))
                          and coalesce(d.phone, '') = coalesce(${b.phone}::text, '')
                    )
                    and ${roomFor({ workspaceId: b.workspaceId, botId: b.botId, serviceId: service.id, resourceId, start, end })}
                    returning id
                `),
            ])
            if (rowsOf(res).length) return { ok: true, booking: info(id, status, resourceId), already: false }
            // Nothing written: our own earlier request, or the limit was reached a moment ago.
            break
        } catch (err) {
            if (!isTaken(err)) throw err
        }
    }
    const fresh = await loadBusy(b.workspaceId, b.botId, b.day, b.day)
    const now2 = same(fresh)
    if (now2) return { ok: true, booking: info(now2.id, now2.status as JawafBookingStatus, now2.resourceId), already: true }
    return fail("taken", "That time has just been taken.", fresh)
}

/** A booking that waits for the team's yes (the default on calls). */
export const holdBooking = (b: NewBooking, now?: Date): Promise<BookResult> => createBooking(b, "held", now)
/** A booking that is confirmed at once (staff, or a call when the business chose "Book directly"). */
export const bookDirect = (b: NewBooking, now?: Date): Promise<BookResult> => createBooking(b, "confirmed", now)

/**
 * One guarded UPDATE: the new time (and resource) is won in the same statement that gives up the old one; for a
 * resource-less service the "at the same time" limit is counted without this booking, under the per-service lock.
 */
async function guardedSet(p: {
    workspaceId: string; botId: string; id: string; serviceId: string; resourceId: string | null; start: Date; end: Date
    from: readonly JawafBookingStatus[]; status: JawafBookingStatus | null
}): Promise<"ok" | "taken" | "gone"> {
    try {
        const [, res] = await db.batch([
            db.execute(lockFor(p.botId, p.serviceId)),
            db.execute(sql`
                update jawaf_booking set starts_at = ${ts(p.start)}, ends_at = ${ts(p.end)}, resource_id = ${p.resourceId},
                       status = coalesce(${p.status}::text, status), updated_at = ${ts(new Date())}
                where id = ${p.id} and workspace_id = ${p.workspaceId} and bot_id = ${p.botId}
                  and status in (${sql.join(p.from.map((s) => sql`${s}`), sql`, `)})
                  and ${roomFor({ ...p, exceptId: p.id })}
                returning id
            `),
        ])
        return rowsOf(res).length ? "ok" : "gone"
    } catch (err) {
        if (isTaken(err)) return "taken"
        throw err
    }
}

const TAKEN = "That time has just been taken. Pick another one."

/**
 * Another day and time, same service and length; the status stays (moving is not confirming). The staff member or
 * room it has comes first when free, else another who does the service.
 */
export async function moveBooking(p: { workspaceId: string; botId: string; id: string; day: string; minutes: number; now?: Date }): Promise<BookedInfo> {
    const now = p.now ?? new Date()
    const today = nepalDate(now)
    const current = await getBooking(p.workspaceId, p.botId, p.id)
    if (!current) throw new AppError("notfound", "This booking is not here any more.")
    if (!LIVE.includes(current.status)) throw new AppError("conflict", "Only a held or confirmed booking can be moved.")
    if (p.day < today) throw new AppError("validation", "That day has passed.")
    if (p.day > addDays(today, JAWAF_BOOK_AHEAD_DAYS)) throw new AppError("validation", `Bookings can be made up to ${JAWAF_BOOK_AHEAD_DAYS} days ahead.`)
    const [setup, busy] = await Promise.all([loadBookingSetup(p.workspaceId, p.botId, today), loadBusy(p.workspaceId, p.botId, p.day, p.day)])
    const service = setup.services.find((s) => s.id === current.serviceId)
    if (!service) throw new AppError("notfound", "This booking's service is not here any more.")
    const length = (Date.parse(current.endsAt) - Date.parse(current.startsAt)) / 60_000
    const start = toInstant(p.day, p.minutes)
    const end = new Date(start.getTime() + length * 60_000)
    const free = resourcesFreeAt(setup, { ...service, active: true }, p.day, p.minutes, busy, { now, exceptId: p.id, minutes: length })
    const ordered = [...free].sort((a, b) => Number(b === current.resourceId) - Number(a === current.resourceId))
    if (!ordered.length) throw new AppError("conflict", "That time is not free for this booking. Pick another one.")
    for (const resourceId of ordered.slice(0, 3)) {
        const r = await guardedSet({ workspaceId: p.workspaceId, botId: p.botId, id: p.id, serviceId: service.id, resourceId, start, end, from: LIVE, status: null })
        if (r === "ok") return { id: p.id, status: current.status, serviceId: service.id, service: service.name, resourceId, resource: resourceName(setup, resourceId), start, end }
        if (r === "gone") break
    }
    const after = await getBooking(p.workspaceId, p.botId, p.id)
    if (after && after.startsAt === start.toISOString() && LIVE.includes(after.status)) {
        return { id: p.id, status: after.status, serviceId: service.id, service: service.name, resourceId: after.resourceId, resource: after.resource, start, end }
    }
    throw new AppError("conflict", after && !LIVE.includes(after.status) ? "This booking was closed a moment ago. Look at it again." : TAKEN)
}

/**
 * Confirm, cancel, done, did not come, or back to confirmed. `from` is the status the person saw: a change made by
 * someone else in between is refused, not overwritten.
 */
export async function setBookingStatus(p: { workspaceId: string; botId: string; id: string; from: JawafBookingStatus; to: JawafBookingStatus; now?: Date }): Promise<void> {
    if (!JAWAF_BOOKING_MOVES[p.from].includes(p.to)) throw new AppError("validation", "That change is not possible for this booking.")
    const now = p.now ?? new Date()
    const current = await getBooking(p.workspaceId, p.botId, p.id)
    if (!current) throw new AppError("notfound", "This booking is not here any more.")
    if (current.status !== p.from) throw new AppError("conflict", "Someone changed this booking a moment ago. Look at it again.")
    if ((p.to === "done" || p.to === "no_show") && Date.parse(current.startsAt) > now.getTime()) {
        throw new AppError("validation", "This booking has not started yet.")
    }
    // Back to confirmed from a closed booking takes the time again: guarded like a new booking.
    if (p.to === "confirmed" && !LIVE.includes(p.from)) {
        const r = await guardedSet({
            workspaceId: p.workspaceId, botId: p.botId, id: p.id, serviceId: current.serviceId, resourceId: current.resourceId,
            start: new Date(current.startsAt), end: new Date(current.endsAt), from: [p.from], status: "confirmed",
        })
        if (r === "ok") return
        throw new AppError("conflict", r === "taken" ? "That time has been given to someone else. Move it to a new time." : "Someone changed this booking a moment ago. Look at it again.")
    }
    const [row] = await db.update(jawafBooking).set({ status: p.to, updatedAt: new Date() })
        .where(and(eq(jawafBooking.id, p.id), eq(jawafBooking.workspaceId, p.workspaceId), eq(jawafBooking.botId, p.botId), eq(jawafBooking.status, p.from)))
        .returning({ id: jawafBooking.id })
    if (!row) throw new AppError("conflict", "Someone changed this booking a moment ago. Look at it again.")
}

// --- Reads ----------------------------------------------------------------------------------------------------------

const columns = {
    id: jawafBooking.id, serviceId: jawafBooking.serviceId, service: jawafService.name, resourceId: jawafBooking.resourceId, resource: jawafResource.name,
    resourceKind: jawafResource.kind, startsAt: jawafBooking.startsAt, endsAt: jawafBooking.endsAt, status: jawafBooking.status, name: jawafBooking.name,
    phone: jawafBooking.phone, note: jawafBooking.note, createdBy: jawafBooking.createdBy, createdAt: jawafBooking.createdAt, contactId: jawafBooking.contactId,
    // Booked mid-call, before the call row was linked: found by Sarvam's id.
    callId: sql<string | null>`coalesce(${jawafBooking.callId}, (select c.id from jawaf_call c where c.interaction_id = ${jawafBooking.interactionId} and c.bot_id = ${jawafBooking.botId} limit 1))`,
}

type Stored = {
    id: string; serviceId: string; service: string; resourceId: string | null; resource: string | null; resourceKind: string | null
    startsAt: Date; endsAt: Date; status: string; name: string; phone: string | null; note: string; createdBy: string; createdAt: Date
    contactId: string | null; callId: string | null
}

const isKind = (k: string | null): k is JawafResourceKind => (JAWAF_RESOURCE_KINDS as readonly string[]).includes(k ?? "")

function toRow(r: Stored): JawafBookingRow {
    return {
        ...r,
        resourceKind: isKind(r.resourceKind) ? r.resourceKind : null,
        status: r.status as JawafBookingStatus,
        createdBy: r.createdBy as JawafBookingCreator,
        startsAt: r.startsAt.toISOString(),
        endsAt: r.endsAt.toISOString(),
        createdAt: r.createdAt.toISOString(),
        day: nepalDate(r.startsAt),
        time: hhmm(nepalMinutes(r.startsAt)),
    }
}

const base = () => db.select(columns).from(jawafBooking)
    .innerJoin(jawafService, eq(jawafService.id, jawafBooking.serviceId))
    .leftJoin(jawafResource, eq(jawafResource.id, jawafBooking.resourceId))

export async function getBooking(workspaceId: string, botId: string, id: string): Promise<JawafBookingRow | null> {
    const [r] = await base().where(and(eq(jawafBooking.id, id), eq(jawafBooking.workspaceId, workspaceId), eq(jawafBooking.botId, botId))).limit(1)
    return r ? toRow(r) : null
}

export interface ListBookingsInput {
    workspaceId: string
    botId: string
    /** Nepal days, both included. */
    from?: string
    to?: string
    statuses?: readonly JawafBookingStatus[]
    /** Only bookings that have not ended yet. */
    upcoming?: boolean
    limit?: number
}

/** Bookings by day range and status, soonest first. `capped` = there were more than `limit`. */
export async function listBookings(p: ListBookingsInput): Promise<{ rows: JawafBookingRow[]; capped: boolean }> {
    const limit = Math.min(p.limit ?? JAWAF_BOOKINGS_LIST_MAX, JAWAF_BOOKINGS_LIST_MAX)
    const rows = await base()
        .where(and(
            eq(jawafBooking.workspaceId, p.workspaceId), eq(jawafBooking.botId, p.botId),
            p.from ? gte(jawafBooking.startsAt, toInstant(p.from, 0)) : undefined,
            p.to ? lt(jawafBooking.startsAt, toInstant(addDays(p.to, 1), 0)) : undefined,
            p.statuses?.length ? inArray(jawafBooking.status, [...p.statuses]) : undefined,
            p.upcoming ? gte(jawafBooking.endsAt, new Date()) : undefined,
        ))
        .orderBy(asc(jawafBooking.startsAt), asc(jawafBooking.id))
        .limit(limit + 1)
    return { rows: rows.slice(0, limit).map(toRow), capped: rows.length > limit }
}

/** Today (live and done), held still waiting, and live bookings in the 7 days from today - one query. */
export async function bookingStats(workspaceId: string, botId: string, now = new Date()): Promise<JawafBookingStats> {
    const today = nepalDate(now)
    const [t0, t1, t7] = [toInstant(today, 0), toInstant(addDays(today, 1), 0), toInstant(addDays(today, 7), 0)]
    const [r] = await db.select({
        today: sql<number>`count(*) filter (where ${jawafBooking.startsAt} >= ${ts(t0)} and ${jawafBooking.startsAt} < ${ts(t1)} and ${jawafBooking.status} in ('held', 'confirmed', 'done'))::int`,
        held: sql<number>`count(*) filter (where ${jawafBooking.status} = 'held' and ${jawafBooking.endsAt} >= ${ts(now)})::int`,
        week: sql<number>`count(*) filter (where ${jawafBooking.startsAt} >= ${ts(t0)} and ${jawafBooking.startsAt} < ${ts(t7)} and ${jawafBooking.status} in (${liveList}))::int`,
    }).from(jawafBooking).where(and(eq(jawafBooking.workspaceId, workspaceId), eq(jawafBooking.botId, botId), gte(jawafBooking.endsAt, t0)))
    return { today: Number(r?.today ?? 0), held: Number(r?.held ?? 0), week: Number(r?.week ?? 0) }
}

/** For the tools: offers with resource names. */
export const namedOffers = (setup: BookingSetup, offers: Offer[]) => offers.map((o) => ({ ...o, resource: resourceName(setup, o.resourceId) }))

export { needsResource }
