"use server"

/**
 * Jawaf > Bookings (plan/main/jawaf/jawaf-voice.md task 10): the list, free times, Add booking, status changes and
 * Move. Every export checks the session and the workspace's Jawaf level (view to read, answer to change), then loads
 * the bot through `loadBot` (workspace + bot); the engine (lib/jawaf/bookings) filters by both again.
 */
import { requireSession } from "@repo/auth/next"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { bookDirect, freeTimes, getBooking, moveBooking, setBookingStatus } from "@/lib/jawaf/bookings/engine"
import { minutesOf } from "@/lib/jawaf/bookings/nepal-time"
import { readBookingsPage } from "@/lib/jawaf/bookings/page-data"
import { readPhone } from "@/lib/jawaf/bookings/spoken-time"
import { loadBot } from "@/lib/jawaf/bots"
import { requireWorkspaceAccess } from "@/lib/workspace"
import {
    jawafAddBookingSchema, jawafBookingStatusSchema, jawafBookingsListSchema, jawafFreeTimesSchema, jawafMoveBookingSchema,
    type JawafAddBookingInput, type JawafBookingStatusInput, type JawafBookingsListInput, type JawafFreeTimesInput, type JawafMoveBookingInput,
} from "@/schemas/jawaf-bookings"
import type { JawafBookingRow, JawafBookingsData, JawafFreeTimes } from "@/types/jawaf-bookings"

export async function getJawafBookings(input: JawafBookingsListInput): Promise<ActionResult<JawafBookingsData>> {
    try {
        await requireSession()
        const parsed = jawafBookingsListSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "Those bookings could not be read.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await readBookingsPage(await loadBot(ws.id, parsed.data.botId), parsed.data.tab))
    } catch (err) {
        return fail(err, "jawaf.bookings.list")
    }
}

export async function getJawafFreeTimes(input: JawafFreeTimesInput): Promise<ActionResult<JawafFreeTimes>> {
    try {
        await requireSession()
        const parsed = jawafFreeTimesSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "Pick a service and a day.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        const bot = await loadBot(ws.id, parsed.data.botId)
        return ok(await freeTimes({ workspaceId: ws.id, botId: bot.id, serviceId: parsed.data.serviceId, day: parsed.data.day, exceptBookingId: parsed.data.movingId }))
    } catch (err) {
        return fail(err, "jawaf.bookings.free")
    }
}

/** Staff book a confirmed time. Pressing twice returns the first booking (same person, time and service). */
export async function addJawafBooking(input: JawafAddBookingInput): Promise<ActionResult<JawafBookingRow>> {
    try {
        const session = await requireSession()
        const parsed = jawafAddBookingSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the booking's details.")
        const ws = await requireWorkspaceAccess("jawaf", "answer")
        const bot = await loadBot(ws.id, parsed.data.botId)
        if (!bot.bookingsEnabled) return failWith("validation", "Bookings are off for this bot. Turn them on in Settings first.")
        const phone = readPhone(parsed.data.phone)
        if (!phone) return failWith("validation", "Enter a Nepal mobile number starting with 98 or 97 (10 digits), or a number with its country code.")
        const result = await bookDirect({
            workspaceId: ws.id, botId: bot.id, serviceId: parsed.data.serviceId, day: parsed.data.day, minutes: minutesOf(parsed.data.time),
            name: parsed.data.name, phone, note: parsed.data.note, actor: { by: "staff", userId: session.user.id },
        })
        if (!result.ok) return failWith("conflict", result.reason === "taken" || result.reason === "not_free" ? `${result.note} Pick another one.` : result.note)
        const row = await getBooking(ws.id, bot.id, result.booking.id)
        if (!row) return failWith("notfound", "The booking was saved but could not be read. Refresh the page.")
        return ok(row)
    } catch (err) {
        return fail(err, "jawaf.bookings.add")
    }
}

export async function setJawafBookingStatus(input: JawafBookingStatusInput): Promise<ActionResult<JawafBookingRow>> {
    try {
        await requireSession()
        const parsed = jawafBookingStatusSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That change could not be read.")
        const ws = await requireWorkspaceAccess("jawaf", "answer")
        const bot = await loadBot(ws.id, parsed.data.botId)
        await setBookingStatus({ workspaceId: ws.id, botId: bot.id, id: parsed.data.id, from: parsed.data.from, to: parsed.data.to })
        const row = await getBooking(ws.id, bot.id, parsed.data.id)
        if (!row) return failWith("notfound", "This booking is not here any more.")
        return ok(row)
    } catch (err) {
        return fail(err, "jawaf.bookings.status")
    }
}

export async function moveJawafBooking(input: JawafMoveBookingInput): Promise<ActionResult<JawafBookingRow>> {
    try {
        await requireSession()
        const parsed = jawafMoveBookingSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Pick a day and a free time.")
        const ws = await requireWorkspaceAccess("jawaf", "answer")
        const bot = await loadBot(ws.id, parsed.data.botId)
        await moveBooking({ workspaceId: ws.id, botId: bot.id, id: parsed.data.id, day: parsed.data.day, minutes: minutesOf(parsed.data.time) })
        const row = await getBooking(ws.id, bot.id, parsed.data.id)
        if (!row) return failWith("notfound", "This booking is not here any more.")
        return ok(row)
    } catch (err) {
        return fail(err, "jawaf.bookings.move")
    }
}
