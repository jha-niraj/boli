import "server-only"
import { and, db, eq } from "@repo/db"
import { jawafBot, jawafFollowUp } from "@repo/db/schema"
import { safeEqual } from "@repo/crypto/password"
import { AppError } from "@repo/errors"
import { bookDirect, holdBooking, linkContactByPhone, loadBookingSetup, loadBusy, noTimeNote, type BookResult } from "@/lib/jawaf/bookings/engine"
import { addDays, hhmm, nepalDate, sayDate, sayLanguage, sayTime, toInstant, type SayLanguage } from "@/lib/jawaf/bookings/nepal-time"
import { businessSpans, freeOffers, gridMinutes, hasHours, needsResource, resourceSpans, resourcesFor, whyNone, type BookingSetup, type BusySpan, type Offer, type SetupService } from "@/lib/jawaf/bookings/slots"
import { PART_SPAN, readDate, readPhone, readTime, type SpokenTime } from "@/lib/jawaf/bookings/spoken-time"
import { JAWAF_BOOK_AHEAD_DAYS } from "@/schemas/jawaf-bookings"
import { verifyCallToken, type CallTokenClaims } from "./call-token"

/**
 * The shared voice agent's in-call tools (packages/jawaf/src/voice/agent.md): POST /api/jawaf/voice/tool/<name> with
 * `Authorization: Bearer VOICE_TOOL_SECRET`. No AI here: silence is what the caller hears, so every tool answers fast
 * (a reply is sent by 9 s whatever happens; Sarvam waits at most 10 s).
 *
 * - Request: a JSON body (or query params) filled by Sarvam from the agent's variables and the call context. Every
 *   field is optional. `call_token` (the signed token of THIS call) names the workspace, bot and call; nothing a caller
 *   says can point a tool at another bot.
 * - Reply (Relay's contract): flat JSON, every field always present ("" when empty, booleans as booleans), with a
 *   `message` the agent can say. A caller's mistake is HTTP 200 with a helpful message; only a wrong secret, an unknown
 *   tool or a bad / expired call token is an error.
 * - Days and times are said the way a person says them ("Wednesday 16 December", "6:30 pm"), or in Nepali words when
 *   the body's `language` is Nepali ("बुधबार, डिसेम्बर 16", "बेलुका साढे 6 बजे"); machine fields stay `YYYY-MM-DD` / `HH:mm`.
 */

type Flat = Record<string, string | boolean>
interface Problem { status: string; message: string }
interface Bot { name: string; bookingsEnabled: boolean; bookingMode: string }
interface Context { claims: CallTokenClaims; bot: Bot; arg: (...names: string[]) => string; now: Date; today: string; lang: SayLanguage }

const refuse = (status: number, error: string, kind: string) => Response.json({ success: false, error, kind }, { status, headers: { "Cache-Control": "no-store" } })

/** Blank, whitespace-only and `__LIKE_THIS__` placeholders count as not set. */
function toolSecret(): string {
    const value = process.env.VOICE_TOOL_SECRET?.trim()
    if (!value || value.startsWith("__")) throw new AppError("unknown", "VOICE_TOOL_SECRET is not set")
    return value
}

export async function handleJawafVoiceTool(name: string, request: Request): Promise<Response> {
    const given = /^Bearer\s+(.+)$/i.exec(request.headers.get("authorization") ?? "")?.[1]?.trim() ?? ""
    if (!safeEqual(given, toolSecret())) return refuse(401, "Wrong or missing tool secret", "auth")
    const tool = TOOLS.get(name.toLowerCase().replace(/_/g, "-"))
    if (!tool) return refuse(404, "No such tool", "notfound")

    const arg = await readArgs(request)
    const claims = await verifyCallToken(arg("call_token"))
    if (!claims) return refuse(401, "Bad or expired call token", "token")
    const [bot] = await db.select({ name: jawafBot.name, bookingsEnabled: jawafBot.bookingsEnabled, bookingMode: jawafBot.bookingMode }).from(jawafBot)
        .where(and(eq(jawafBot.id, claims.botId), eq(jawafBot.workspaceId, claims.workspaceId))).limit(1)
    if (!bot) return refuse(404, "This bot is not here any more", "notfound")

    const now = new Date()
    const x: Context = { claims, bot, arg, now, today: nepalDate(now), lang: sayLanguage(arg("language", "caller_language")) }
    let timer: ReturnType<typeof setTimeout> | undefined
    const slow = new Promise<Flat>((resolve) => {
        timer = setTimeout(() => resolve({ ...tool.blank, status: "slow", message: "Sorry, that is taking too long. I will take your details and the team will call you back." }), 9000)
    })
    try {
        const reply = await Promise.race([tool.run(x), slow])
        return Response.json({ ...tool.blank, ...reply }, { headers: { "Cache-Control": "no-store" } })
    } catch (err) {
        console.error(`[jawaf voice tool] ${name} failed`, err instanceof Error ? err.message : err)
        // Still a reply the agent can say: it promises nothing.
        return Response.json({ ...tool.blank, status: "error", message: "I cannot check that right now. I will take your details and the team will call you back." }, { headers: { "Cache-Control": "no-store" } })
    } finally {
        if (timer) clearTimeout(timer)
    }
}

/** A value by the first of its names that has one. What Sarvam did not fill ("{{phone}}", "@name", "none") is empty. */
async function readArgs(request: Request): Promise<Context["arg"]> {
    const body: unknown = await request.json().catch(() => null)
    const values = new Map<string, string>(new URL(request.url).searchParams)
    if (body && typeof body === "object") {
        for (const [k, v] of Object.entries(body)) if (["string", "number", "boolean"].includes(typeof v)) values.set(k, String(v))
    }
    return (...names) => {
        for (const n of names) {
            const v = values.get(n)?.trim().slice(0, n === "call_token" ? 600 : 300)
            if (v && !/^(\{\{.*|@\w+|null|none|undefined|unknown|n\/a|not[_ ]provided)$/i.test(v)) return v
        }
        return ""
    }
}

// --- Names: services and staff ----------------------------------------------------------------------------------------

/** Lower case, punctuation gone, one space round every word. */
const simple = (s: string) => ` ${s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim()} `
const ANYONE = /\b(any|anyone|anybody|no preference|whoever|whichever|jo pani|jasle pani|first available)\b|जो पनि|जसले पनि/i

/** One letter wrong, missing or extra: names arrive through speech recognition. */
function near(a: string, b: string): boolean {
    if (a === b) return true
    if (Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false
    let i = 0
    while (i < a.length && a[i] === b[i]) i++
    let j = 0
    while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++
    return Math.max(a.length, b.length) - i - j <= 1
}

/** The best match by words in common; null when nothing matches. */
function bestByName<T extends { name: string }>(all: T[], said: string): T | null {
    const asked = simple(said).split(" ").filter((w) => w.length > 1)
    if (!asked.length) return null
    const whole = simple(said)
    const scored = all.map((item) => {
        const words = simple(item.name).split(" ").filter(Boolean)
        const hits = asked.filter((w) => words.some((x) => near(w, x))).length
        return { item, score: whole.includes(simple(item.name)) ? 100 : hits / Math.max(1, words.length) }
    })
    const best = scored.reduce<{ item: T; score: number } | null>((b, s) => (s.score > (b?.score ?? 0) ? s : b), null)
    return best?.item ?? null
}

const list = (items: string[], word: string) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}`)

function pickService(setup: BookingSetup, said: string): SetupService | Problem {
    const active = setup.services.filter((s) => s.active)
    if (!active.length) return { status: "no_services", message: "Bookings are not set up yet. I will take a message and the team will call you back." }
    const names = list(active.map((s) => s.name), "or")
    if (!said) return active.length === 1 && active[0] ? active[0] : { status: "which_service", message: `What would you like to book: ${names}?` }
    return bestByName(active, said) ?? (active.length === 1 && active[0] ? active[0] : { status: "unknown_service", message: `We do not book that. We can book ${names}. Which one would you like?` })
}

/** The staff member or room asked for; undefined = anyone who does the service. */
function pickStaff(setup: BookingSetup, service: SetupService, said: string): string | undefined | Problem {
    if (!said || ANYONE.test(said) || !needsResource(service)) return undefined
    const able = resourcesFor(setup, service)
    const hit = bestByName(able, said)
    if (hit) return hit.id
    return { status: "unknown_staff", message: `${service.name} is with ${list(able.map((r) => r.name), "or")}. Who would you like?` }
}

const isProblem = (v: unknown): v is Problem => typeof v === "object" && v !== null && "message" in v && "status" in v

// --- Offers ---------------------------------------------------------------------------------------------------------

const LOOK_AHEAD = 14
interface Named extends Offer { resource: string }

const named = (setup: BookingSetup, offers: Offer[]): Named[] => offers.map((o) => ({ ...o, resource: (o.resourceId && setup.resources.find((r) => r.id === o.resourceId)?.name) || "" }))

/** At most three: nearest to the time asked, or spread over the part of the day, so the caller has a real choice. */
function three(offers: Named[], want: SpokenTime, at: number | null): Named[] {
    if (at !== null) return [...offers].sort((a, b) => Math.abs(a.minutes - at) - Math.abs(b.minutes - at)).slice(0, 3).sort((a, b) => a.minutes - b.minutes)
    const [from, to] = want.kind === "part" ? PART_SPAN[want.part] : [0, 1440]
    const inPart = offers.filter((o) => o.minutes >= from && o.minutes < to)
    const pool = inPart.length ? inPart : offers
    if (pool.length <= 3) return pool
    return [pool[0], pool[Math.floor((pool.length - 1) / 2)], pool.at(-1)].filter((o): o is Named => !!o)
}

/** The spans this service can start in that day (its staff's or rooms', or the business's). */
const serviceSpans = (setup: BookingSetup, service: SetupService, date: string, resourceId?: string) =>
    needsResource(service)
        ? resourcesFor(setup, service).filter((r) => !resourceId || r.id === resourceId).flatMap((r) => resourceSpans(setup, r.id, date))
        : businessSpans(setup, date)

/** What "6" means here: the reading inside the hours. */
function settle(setup: BookingSetup, service: SetupService, want: SpokenTime, date: string): number | null {
    if (want.kind !== "at") return null
    const spans = serviceSpans(setup, service, date)
    return want.minutes.find((m) => spans.some((s) => m >= s.start && m < s.end)) ?? want.minutes.find((m) => m >= 480) ?? want.minutes[0] ?? null
}

function sayOffers(x: Context, offers: Named[]): string {
    const first = offers[0]?.resource ?? ""
    if (offers.every((o) => o.resource === first)) return `${list(offers.map((o) => sayTime(o.minutes, x.lang)), "or")}${first ? ` with ${first}` : ""}`
    return list(offers.map((o) => `${sayTime(o.minutes, x.lang)}${o.resource ? ` with ${o.resource}` : ""}`), "or")
}
const areFree = (offers: Named[], lead: string) => `${lead} free ${offers.length > 1 ? "times are" : "time is"}`

/** `date` is the day the times are on, which may not be the day asked for. */
function flatOffers(x: Context, date: string, offers: Named[]): Flat {
    const out: Flat = { today: `${sayDate(x.today, x.lang)} ${x.today.slice(0, 4)}`, date: offers.length ? date : "", day: offers.length ? sayDate(date, x.lang) : "" }
    for (const i of [0, 1, 2]) {
        const o = offers[i]
        out[`time_${i + 1}`] = o ? hhmm(o.minutes) : ""
        out[`staff_${i + 1}`] = o?.resource ?? ""
    }
    return out
}
const noOffers = (x: Context): Flat => flatOffers(x, x.today, [])

/** The day's own times, else the first later day with some; `why` says what is wrong with the day asked for. */
function nextOffers(x: Context, setup: BookingSetup, service: SetupService, date: string, busy: BusySpan[], want: SpokenTime, resourceId?: string): { date: string; offers: Named[]; why: string } {
    const last = addDays(x.today, JAWAF_BOOK_AHEAD_DAYS)
    let why = ""
    for (let i = 0; i <= LOOK_AHEAD && addDays(date, i) <= last; i++) {
        const d = addDays(date, i)
        const all = named(setup, freeOffers(setup, service, d, busy, { now: x.now, resourceId }))
        if (all.length) return { date: d, offers: three(all, want, settle(setup, service, want, d)), why }
        if (i === 0) {
            const nowMinutes = Math.floor((x.now.getTime() - toInstant(x.today, 0).getTime()) / 60_000)
            why = noTimeNote(setup, service, d, whyNone(setup, service, d, x.today, nowMinutes), x.lang)
        }
    }
    return { date, offers: [], why }
}

const unclearDate = (x: Context): Problem => ({ status: "unclear_date", message: `I did not catch the day. Today is ${sayDate(x.today, x.lang)}. Which day would suit you?` })

function dateProblem(x: Context, date: string): Problem | null {
    const last = addDays(x.today, JAWAF_BOOK_AHEAD_DAYS)
    if (date < x.today) return { status: "past_date", message: `${sayDate(date, x.lang)} has already passed. Today is ${sayDate(x.today, x.lang)}. Which day would suit you?` }
    if (date > last) return { status: "too_far", message: `We can book up to ${sayDate(last, x.lang)}. Which earlier day would suit you?` }
    return null
}

/** Why this exact time is not to be had. */
function timeProblem(x: Context, setup: BookingSetup, service: SetupService, date: string, at: number): Problem {
    if (toInstant(date, at) <= x.now) return { status: "past_time", message: `${sayTime(at, x.lang)} today has already passed.` }
    const spans = serviceSpans(setup, service, date).filter((s) => at >= s.start && at + service.minutes <= s.end)
    if (!spans.length) return { status: "closed_then", message: `There are no bookings at ${sayTime(at, x.lang)} on ${sayDate(date, x.lang)}.` }
    const grid = gridMinutes(service.minutes)
    return spans.some((s) => (at - s.start) % grid === 0)
        ? { status: "taken", message: `${sayTime(at, x.lang)} on ${sayDate(date, x.lang)} is already taken.` }
        : { status: "closed_then", message: `Bookings do not start at ${sayTime(at, x.lang)}.` }
}

/** A new bot has no hours rows: nothing can be offered, so the agent takes a message. */
const noHours: Problem = { status: "no_hours", message: "Opening hours are not set yet, so I cannot book a time. I will take a message and the team will call you back." }

const bookingsOff: Problem = { status: "bookings_off", message: "Bookings are not taken on calls. Take a message instead: name, mobile number and what they would like, and the team will call back." }

// --- The tools ------------------------------------------------------------------------------------------------------

const FREE_BLANK: Flat = { available: false, status: "", message: "", service: "", today: "", date: "", day: "", time_1: "", time_2: "", time_3: "", staff_1: "", staff_2: "", staff_3: "" }

/** free_times: service, day, time (as said), staff (optional), language (optional). */
async function freeTimesTool(x: Context): Promise<Flat> {
    const none = (p: Problem, service = ""): Flat => ({ ...FREE_BLANK, ...noOffers(x), available: false, service, ...p })
    if (!x.bot.bookingsEnabled) return none(bookingsOff)
    const setup = await loadBookingSetup(x.claims.workspaceId, x.claims.botId, x.today)
    if (!hasHours(setup)) return none(noHours)
    const service = pickService(setup, x.arg("service", "reason", "what"))
    if (isProblem(service)) return none(service)
    const staff = pickStaff(setup, service, x.arg("staff", "doctor", "person", "room"))
    if (isProblem(staff)) return none(staff, service.name)
    const said = x.arg("day", "date", "preferred_date")
    const date = said ? readDate(said, x.today) : x.today
    if (!date) return none(unclearDate(x), service.name)
    const problem = dateProblem(x, date)
    if (problem) return none(problem, service.name)
    // A time that cannot be read still gets the day's times: better than asking again.
    const want: SpokenTime = readTime(x.arg("time", "preferred_time")) ?? { kind: "any" }
    const busy = await loadBusy(x.claims.workspaceId, x.claims.botId, date, addDays(date, LOOK_AHEAD))
    const next = nextOffers(x, setup, service, date, busy, want, staff)
    const { offers } = next
    if (!offers.length) return none({ status: "full", message: `${next.why} Nothing is free in the two weeks after that either. I can take a message for the team.`.trim() }, service.name)

    const reply = (status: string, message: string): Flat => ({ ...FREE_BLANK, available: true, status, message, service: service.name, ...flatOffers(x, next.date, offers) })
    const day = sayDate(next.date, x.lang)
    if (next.date !== date) return reply("other_day", `${next.why} ${areFree(offers, "The next")} on ${day}: ${sayOffers(x, offers)}.`.trim())
    const at = settle(setup, service, want, date)
    if (at === null) return reply("free", `For ${service.name} on ${day} we have ${sayOffers(x, offers)}.`)
    const exact = offers.find((o) => o.minutes === at)
    if (!exact) return reply("other_times", `${timeProblem(x, setup, service, date, at).message} ${areFree(offers, "The nearest")} ${sayOffers(x, offers)}.`)
    const others = offers.filter((o) => o !== exact && o.resource === exact.resource)
    return reply("free", `${sayTime(at, x.lang)} on ${day} is free${exact.resource ? ` with ${exact.resource}` : ""}.${others.length ? ` ${list(others.map((o) => sayTime(o.minutes, x.lang)), "and")} ${others.length > 1 ? "are" : "is"} free too.` : ""}`)
}

const HOLD_BLANK: Flat = {
    ...FREE_BLANK, booked: false, held: false, booking_id: "", booked_date: "", booked_time: "", booked_staff: "",
}

/** hold_booking: service, day, time, name, phone, note, staff (optional), language (optional). */
async function holdBookingTool(x: Context): Promise<Flat> {
    const no = (p: Problem, offers: Flat = noOffers(x), service = ""): Flat => ({ ...HOLD_BLANK, ...offers, booked: false, held: false, service, ...p })
    if (!x.bot.bookingsEnabled) return no(bookingsOff)
    const setup = await loadBookingSetup(x.claims.workspaceId, x.claims.botId, x.today)
    if (!hasHours(setup)) return no(noHours)
    const service = pickService(setup, x.arg("service", "reason", "what"))
    if (isProblem(service)) return no(service)
    const staff = pickStaff(setup, service, x.arg("staff", "doctor", "person", "room"))
    if (isProblem(staff)) return no(staff, undefined, service.name)
    const date = readDate(x.arg("day", "date", "preferred_date"), x.today)
    if (!date) return no(unclearDate(x), undefined, service.name)
    const problem = dateProblem(x, date)
    if (problem) return no(problem, undefined, service.name)
    const want = readTime(x.arg("time", "preferred_time"))
    const at = want ? settle(setup, service, want, date) : null
    if (!want || at === null) return no({ status: "unclear_time", message: `What time on ${sayDate(date, x.lang)} would suit you?` }, undefined, service.name)
    const name = x.arg("name", "caller_name", "customer_name").slice(0, 120)
    if (!name) return no({ status: "missing_name", message: "What name should I put the booking under?" }, undefined, service.name)
    const saidPhone = x.arg("phone", "mobile", "phone_number")
    const phone = readPhone(saidPhone) ?? readPhone(x.arg("user_identifier", "caller_phone"))
    if (!phone) {
        return no(saidPhone
            ? { status: "unclear_phone", message: "I did not catch that number. Please say the ten digit mobile number again." }
            : { status: "missing_phone", message: "Which ten digit mobile number should I put on the booking?" }, undefined, service.name)
    }

    const direct = x.bot.bookingMode === "direct"
    const input = {
        workspaceId: x.claims.workspaceId, botId: x.claims.botId, serviceId: service.id, day: date, minutes: at, name, phone,
        note: x.arg("note", "notes", "details"), resourceId: staff,
        actor: { by: "call" as const, callId: x.claims.callId, interactionId: x.arg("interaction_id") || null },
    }
    const result: BookResult = direct ? await bookDirect(input, x.now) : await holdBooking(input, x.now)
    if (result.ok) {
        const b = result.booking
        const held = b.status === "held"
        const withWho = b.resource ? ` with ${b.resource}` : ""
        const when = `${sayDate(date, x.lang)} at ${sayTime(at, x.lang)}`
        return {
            ...HOLD_BLANK, ...noOffers(x), booked: true, held, status: held ? "held" : "booked", service: service.name,
            message: held
                ? `I have kept ${when} for ${service.name}${withWho}, under ${name}. The team will call to confirm it.`
                : `Booked: ${service.name} on ${when}${withWho}, under ${name}.`,
            booking_id: b.id, booked_date: date, booked_time: hhmm(at), booked_staff: b.resource ?? "",
        }
    }
    if (result.reason === "unknown_service" || result.reason === "past" || result.reason === "too_far") {
        return no({ status: result.reason, message: result.note }, undefined, service.name)
    }
    // Not free, or someone was faster: the nearest other times.
    const busy = await loadBusy(x.claims.workspaceId, x.claims.botId, date, addDays(date, LOOK_AHEAD))
    const next = nextOffers(x, setup, service, date, busy, want, staff)
    const lost = result.reason === "taken"
    const p = lost ? { status: "taken", message: `${sayTime(at, x.lang)} on ${sayDate(date, x.lang)} has just been taken.` }
        : next.why && next.date !== date ? { status: "unavailable", message: next.why } : timeProblem(x, setup, service, date, at)
    if (!next.offers.length) return no({ ...p, message: `${p.message} Nothing else is free in the next two weeks. I can take a message for the team.` }, undefined, service.name)
    const lead = next.date === date ? areFree(next.offers, "The nearest") : `${areFree(next.offers, "The next")} on ${sayDate(next.date, x.lang)}:`
    return no({ ...p, message: `${p.message} ${lead} ${sayOffers(x, next.offers)}. Which one would you like?` }, flatOffers(x, next.date, next.offers), service.name)
}

const LEAVE_BLANK: Flat = { saved: false, status: "", message: "", follow_up_id: "" }
const URGENT = /\b(urgent|asap|emergency|today|right away|jaldi|chhito|chito|turuntai|turunta|high)\b|छिटो|तुरुन्त|तुरुन्तै|अत्यावश्यक/i

/** leave_message: name, phone, reason, urgency. A follow-up on this call (and the caller as a contact, by phone). */
async function leaveMessageTool(x: Context): Promise<Flat> {
    const name = x.arg("name", "caller_name", "customer_name").slice(0, 120)
    const saidPhone = x.arg("phone", "mobile", "phone_number")
    const phone = readPhone(saidPhone) ?? readPhone(x.arg("user_identifier", "caller_phone"))
    const reason = x.arg("reason", "message", "details").slice(0, 500)
    const urgent = URGENT.test(x.arg("urgency", "priority"))
    if (!reason && !name && !phone) return { ...LEAVE_BLANK, status: "missing", message: "What would you like me to tell the team, and which number should they call?" }
    if (saidPhone && !phone) return { ...LEAVE_BLANK, status: "unclear_phone", message: "I did not catch that number. Please say the ten digit mobile number again." }
    if (!phone) return { ...LEAVE_BLANK, status: "missing_phone", message: "Which ten digit mobile number should the team call?" }

    const text = `${urgent ? "Urgent: c" : "C"}all back ${name || "the caller"} on ${phone}: ${reason || "asked the team to call back"}.`
    const { workspaceId, botId, callId } = x.claims
    // Sarvam may ask twice: the same words on the same call are saved once.
    const [same] = await db.select({ id: jawafFollowUp.id }).from(jawafFollowUp)
        .where(and(eq(jawafFollowUp.workspaceId, workspaceId), eq(jawafFollowUp.botId, botId), eq(jawafFollowUp.callId, callId), eq(jawafFollowUp.text, text))).limit(1)
    const id = same?.id ?? (await db.insert(jawafFollowUp).values({ workspaceId, botId, callId, text, dueAt: urgent ? x.now : null }).returning({ id: jawafFollowUp.id }))[0]?.id ?? ""
    if (!same) await linkContactByPhone({ workspaceId, botId, phone, name, interest: reason, create: true })
    return {
        ...LEAVE_BLANK, saved: Boolean(id), status: "saved", follow_up_id: id,
        message: `I have passed your message to the team${urgent ? " as urgent" : ""}. They will call you back on ${phone.split("").join(" ")}.`,
    }
}

const TOOLS = new Map<string, { run: (x: Context) => Promise<Flat>; blank: Flat }>([
    ["free-times", { run: freeTimesTool, blank: FREE_BLANK }],
    ["hold-booking", { run: holdBookingTool, blank: HOLD_BLANK }],
    ["leave-message", { run: leaveMessageTool, blank: LEAVE_BLANK }],
])
