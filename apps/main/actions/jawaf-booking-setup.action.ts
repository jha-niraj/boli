"use server"

/**
 * Jawaf Settings > Bookings (plan/main/jawaf/jawaf-voice.md task 10, the settings part): the on/off switch and mode,
 * services, staff and rooms (with the services they do and their own hours), the business's weekly hours and days off.
 * Only async exports. Each checks the session and the current workspace's Jawaf level itself (view to read, manage to
 * change - the level the rest of Settings needs), loads the bot through `loadBot(workspace, bot)` and filters every
 * write by bot AND workspace. Every write answers with the whole tab again, so the screen takes one fresh copy.
 */
import { and, db, eq, inArray, isNull } from "@repo/db"
import { jawafBooking, jawafBot, jawafClosure, jawafHours, jawafResource, jawafResourceService, jawafService } from "@repo/db/schema"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { loadBot, type BotRow } from "@/lib/jawaf/bots"
import { requireSession } from "@/lib/session"
import { requireWorkspaceAccess } from "@/lib/workspace"
import { readBookingSetup } from "@/app/(main)/jawaf/settings/_lib/settings-data"
import { jawafIdSchema } from "@/schemas/jawaf"
import {
    hhmmToMinutes, jawafBookingSettingsSchema, jawafBusinessHoursSchema, jawafClosureSchema, jawafReorderSchema, jawafResourceSchema, jawafServiceSchema,
    jawafSetupItemSchema,
    type JawafBookingSettingsInput, type JawafBusinessHoursInput, type JawafClosureInput, type JawafHoursDayInput, type JawafReorderInput,
    type JawafResourceInput, type JawafServiceInput, type JawafSetupItemInput,
} from "@/schemas/jawaf-booking-setup"
import type { JawafBookingSetup } from "@/types/jawaf-settings"

type BatchOp = Parameters<typeof db.batch>[0][number]

/** The bot behind a write: session (fresh), Jawaf manage, the bot of the CURRENT workspace. */
async function managedBot(botId: string): Promise<{ bot: BotRow; workspaceId: string }> {
    await requireSession({ fresh: true })
    const ws = await requireWorkspaceAccess("jawaf", "manage")
    return { bot: await loadBot(ws.id, botId), workspaceId: ws.id }
}

/** A unique-name clash in plain words; anything else goes to `fail`. */
function nameClash(err: unknown, what: string): ActionResult<never> | null {
    if (err instanceof Error && /jawaf_(service|resource)_bot_name_uq/.test(err.message)) return failWith("conflict", `There is already ${what} with that name.`)
    return null
}

/** Hours rows for one owner (the business when resourceId is null). Days with no spans write nothing (closed). */
function hoursRows(days: JawafHoursDayInput[], ids: { workspaceId: string; botId: string; resourceId: string | null }): (typeof jawafHours.$inferInsert)[] {
    return days.flatMap((d) => d.spans.map((s) => ({
        workspaceId: ids.workspaceId,
        botId: ids.botId,
        resourceId: ids.resourceId,
        weekday: d.weekday,
        openMinute: hhmmToMinutes(s.open),
        // 23:59 on the picker means "until the end of the day".
        closeMinute: s.close === "23:59" ? 1440 : hhmmToMinutes(s.close),
    })))
}

export async function getJawafBookingSetup(botId: string): Promise<ActionResult<JawafBookingSetup>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await readBookingSetup(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.bookings.setup.get")
    }
}

/** Bookings on / off and the mode (hold for the team, or book directly when the time is free). */
export async function saveJawafBookingSettings(input: JawafBookingSettingsInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafBookingSettingsSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the booking settings.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        const [row] = await db.update(jawafBot)
            .set({ bookingsEnabled: parsed.data.bookingsEnabled, bookingMode: parsed.data.bookingMode, updatedAt: new Date() })
            .where(and(eq(jawafBot.id, bot.id), eq(jawafBot.workspaceId, workspaceId)))
            .returning()
        if (!row) return failWith("notfound", "That bot could not be found.")
        return ok(await readBookingSetup(row))
    } catch (err) {
        return fail(err, "jawaf.bookings.settings")
    }
}

/** Add or change one service. A new one goes to the end of the list. */
export async function saveJawafService(input: JawafServiceInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafServiceSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the service.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        const { id, botId: _b, ...fields } = parsed.data
        if (id) {
            const [row] = await db.update(jawafService)
                .set({ ...fields, updatedAt: new Date() })
                .where(and(eq(jawafService.id, id), eq(jawafService.botId, bot.id), eq(jawafService.workspaceId, workspaceId)))
                .returning({ id: jawafService.id })
            if (!row) return failWith("notfound", "That service could not be found. It may have been removed.")
        } else {
            const existing = await db.select({ sort: jawafService.sort }).from(jawafService).where(eq(jawafService.botId, bot.id))
            const sort = existing.reduce((m, r) => Math.max(m, r.sort + 1), 0)
            await db.insert(jawafService).values({ ...fields, workspaceId, botId: bot.id, sort })
        }
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return nameClash(err, "a service") ?? fail(err, "jawaf.bookings.service.save")
    }
}

/** Delete a service that was never booked. One with bookings is turned off instead (the screen offers that). */
export async function deleteJawafService(input: JawafSetupItemInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafSetupItemSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That service could not be found.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        const [booked] = await db.select({ id: jawafBooking.id }).from(jawafBooking)
            .where(and(eq(jawafBooking.botId, bot.id), eq(jawafBooking.serviceId, parsed.data.id))).limit(1)
        if (booked) return failWith("conflict", "This service has bookings, so it cannot be deleted. Turn it off instead.")
        await db.delete(jawafService).where(and(eq(jawafService.id, parsed.data.id), eq(jawafService.botId, bot.id), eq(jawafService.workspaceId, workspaceId)))
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return fail(err, "jawaf.bookings.service.delete")
    }
}

/** The order services are offered in (the dragged list, top first). Ids of another bot match nothing. */
export async function reorderJawafServices(input: JawafReorderInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafReorderSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That order could not be saved.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        const ops = parsed.data.ids.map((id, sort) => db.update(jawafService).set({ sort })
            .where(and(eq(jawafService.id, id), eq(jawafService.botId, bot.id), eq(jawafService.workspaceId, workspaceId))))
        const [first, ...rest] = ops
        if (first) await db.batch([first, ...rest])
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return fail(err, "jawaf.bookings.service.reorder")
    }
}

/** Replace the business's weekly hours (all seven days are sent; a day with no times is closed). */
export async function saveJawafBusinessHours(input: JawafBusinessHoursInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafBusinessHoursSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the opening hours.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        const rows = hoursRows(parsed.data.days, { workspaceId, botId: bot.id, resourceId: null })
        const ops: [BatchOp, ...BatchOp[]] = [
            db.delete(jawafHours).where(and(eq(jawafHours.botId, bot.id), eq(jawafHours.workspaceId, workspaceId), isNull(jawafHours.resourceId))),
        ]
        if (rows.length) ops.push(db.insert(jawafHours).values(rows))
        await db.batch(ops)
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return fail(err, "jawaf.bookings.hours")
    }
}

/**
 * Add or change one person or room: name, kind, on / off, the services they do (none = they are not needed for any
 * service) and their own hours (null = the business hours). One batch, so the links and hours change together.
 */
export async function saveJawafResource(input: JawafResourceInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafResourceSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the details.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        const d = parsed.data

        // Only this bot's services can be linked.
        const wanted = [...new Set(d.serviceIds)]
        const known = wanted.length
            ? await db.select({ id: jawafService.id }).from(jawafService).where(and(eq(jawafService.botId, bot.id), inArray(jawafService.id, wanted)))
            : []
        if (known.length !== wanted.length) return failWith("validation", "One of the services was removed. Reopen this and try again.")

        let resourceId = d.id
        let head: BatchOp
        if (resourceId) {
            const [exists] = await db.select({ id: jawafResource.id }).from(jawafResource)
                .where(and(eq(jawafResource.id, resourceId), eq(jawafResource.botId, bot.id), eq(jawafResource.workspaceId, workspaceId))).limit(1)
            if (!exists) return failWith("notfound", "That person or room could not be found. It may have been removed.")
            head = db.update(jawafResource).set({ name: d.name, kind: d.kind, active: d.active, updatedAt: new Date() })
                .where(and(eq(jawafResource.id, resourceId), eq(jawafResource.botId, bot.id)))
        } else {
            resourceId = crypto.randomUUID()
            const existing = await db.select({ sort: jawafResource.sort }).from(jawafResource).where(eq(jawafResource.botId, bot.id))
            const sort = existing.reduce((m, r) => Math.max(m, r.sort + 1), 0)
            head = db.insert(jawafResource).values({ id: resourceId, workspaceId, botId: bot.id, name: d.name, kind: d.kind, active: d.active, sort })
        }

        const ops: [BatchOp, ...BatchOp[]] = [
            head,
            db.delete(jawafResourceService).where(and(eq(jawafResourceService.resourceId, resourceId), eq(jawafResourceService.botId, bot.id))),
            db.delete(jawafHours).where(and(eq(jawafHours.resourceId, resourceId), eq(jawafHours.botId, bot.id))),
        ]
        if (wanted.length) {
            ops.push(db.insert(jawafResourceService).values(wanted.map((serviceId) => ({ workspaceId, botId: bot.id, resourceId: resourceId as string, serviceId }))))
        }
        const hours = d.hours ? hoursRows(d.hours, { workspaceId, botId: bot.id, resourceId }) : []
        if (hours.length) ops.push(db.insert(jawafHours).values(hours))
        await db.batch(ops)
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return nameClash(err, "someone or a room") ?? fail(err, "jawaf.bookings.resource.save")
    }
}

/** Delete a person or room that was never booked; one with bookings is turned off instead. */
export async function deleteJawafResource(input: JawafSetupItemInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafSetupItemSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That person or room could not be found.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        const [booked] = await db.select({ id: jawafBooking.id }).from(jawafBooking)
            .where(and(eq(jawafBooking.botId, bot.id), eq(jawafBooking.resourceId, parsed.data.id))).limit(1)
        if (booked) return failWith("conflict", "They have bookings, so they cannot be deleted. Turn them off instead.")
        await db.delete(jawafResource).where(and(eq(jawafResource.id, parsed.data.id), eq(jawafResource.botId, bot.id), eq(jawafResource.workspaceId, workspaceId)))
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return fail(err, "jawaf.bookings.resource.delete")
    }
}

export async function reorderJawafResources(input: JawafReorderInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafReorderSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That order could not be saved.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        const ops = parsed.data.ids.map((id, sort) => db.update(jawafResource).set({ sort })
            .where(and(eq(jawafResource.id, id), eq(jawafResource.botId, bot.id), eq(jawafResource.workspaceId, workspaceId))))
        const [first, ...rest] = ops
        if (first) await db.batch([first, ...rest])
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return fail(err, "jawaf.bookings.resource.reorder")
    }
}

/** A day or days off, for the business or one person or room. Bookings already made in the range stay. */
export async function addJawafClosure(input: JawafClosureInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const session = await requireSession({ fresh: true })
        const parsed = jawafClosureSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the days off.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        const bot = await loadBot(ws.id, parsed.data.botId)
        const d = parsed.data
        if (d.resourceId) {
            const [r] = await db.select({ id: jawafResource.id }).from(jawafResource)
                .where(and(eq(jawafResource.id, d.resourceId), eq(jawafResource.botId, bot.id))).limit(1)
            if (!r) return failWith("validation", "That person or room was removed. Pick again.")
        }
        await db.insert(jawafClosure).values({
            workspaceId: ws.id, botId: bot.id, resourceId: d.resourceId, startsOn: d.startsOn, endsOn: d.endsOn, reason: d.reason, createdById: session.user.id,
        })
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return fail(err, "jawaf.bookings.closure.add")
    }
}

export async function removeJawafClosure(input: JawafSetupItemInput): Promise<ActionResult<JawafBookingSetup>> {
    try {
        const parsed = jawafSetupItemSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "Those days off could not be found.")
        const { bot, workspaceId } = await managedBot(parsed.data.botId)
        await db.delete(jawafClosure).where(and(eq(jawafClosure.id, parsed.data.id), eq(jawafClosure.botId, bot.id), eq(jawafClosure.workspaceId, workspaceId)))
        return ok(await readBookingSetup(bot))
    } catch (err) {
        return fail(err, "jawaf.bookings.closure.remove")
    }
}
