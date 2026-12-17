import "server-only"
import { and, asc, count, db, eq, gte, isNull } from "@repo/db"
import { jawafBooking, jawafClosure, jawafHours, jawafResource, jawafResourceService, jawafService } from "@repo/db/schema"
import { JAWAF_BOOKING_MODES, JAWAF_RESOURCE_KINDS, JAWAF_VOICE_LANGUAGES, type JawafBookingMode, type JawafResourceKind, type JawafVoiceLanguage } from "@repo/boli/jawaf"
import { loadFactSheet, VOICE_FACT_SHEET_BYTES } from "@repo/jawaf/voice"
import type { BotRow } from "@/lib/jawaf/bots"
import { greetingFor } from "@/lib/jawaf/voice/setup"
import { minutesToHhmm } from "@/schemas/jawaf-booking-setup"
import type { JawafBookingSetup, JawafHoursDay, JawafResourceRow, JawafVoiceSettings } from "@/types/jawaf-settings"

/**
 * Reads behind Settings > Voice and Settings > Bookings (plan/main/jawaf/jawaf-voice.md tasks 9 and 10). The page and
 * the actions both call these with a bot already loaded through `loadBot(workspaceId, botId)`, so the tenant check is
 * done; every query here still names the bot. Reads never write.
 */

const oneOf = <T extends string>(list: readonly T[], v: string, d: T): T => ((list as readonly string[]).includes(v) ? (v as T) : d)

export async function readVoiceSettings(bot: BotRow): Promise<JawafVoiceSettings> {
    const sheet = await loadFactSheet(bot.id)
    const defaults = Object.fromEntries(
        JAWAF_VOICE_LANGUAGES.map((l) => [l, greetingFor({ name: bot.name, voiceGreeting: null, voiceLanguage: l })]),
    ) as Record<JawafVoiceLanguage, string>
    return {
        botId: bot.id,
        voiceEnabled: bot.voiceEnabled,
        voiceLanguage: oneOf(JAWAF_VOICE_LANGUAGES, bot.voiceLanguage, "ne-hi-voice"),
        voiceSpeaker: bot.voiceSpeaker,
        voiceGreeting: bot.voiceGreeting,
        defaultGreetings: defaults,
        factSheet: { bytes: sheet.bytes, budget: VOICE_FACT_SHEET_BYTES, truncated: sheet.truncated },
    }
}

/** Today's date in Nepal, YYYY-MM-DD (closures are the business's calendar days). */
export function nepalToday(): string {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kathmandu", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date())
}

type HoursRow = typeof jawafHours.$inferSelect

/** Rows -> seven days in order (missing days closed). */
function toWeek(rows: HoursRow[]): JawafHoursDay[] {
    return Array.from({ length: 7 }, (_, weekday) => ({
        weekday,
        spans: rows
            .filter((r) => r.weekday === weekday)
            .sort((a, b) => a.openMinute - b.openMinute)
            .map((r) => ({ open: minutesToHhmm(r.openMinute), close: minutesToHhmm(r.closeMinute) })),
    }))
}

export async function readBookingSetup(bot: BotRow): Promise<JawafBookingSetup> {
    const [services, resources, links, hours, closures, serviceUse, resourceUse] = await db.batch([
        db.select().from(jawafService).where(eq(jawafService.botId, bot.id)).orderBy(asc(jawafService.sort), asc(jawafService.createdAt)),
        db.select().from(jawafResource).where(eq(jawafResource.botId, bot.id)).orderBy(asc(jawafResource.sort), asc(jawafResource.createdAt)),
        db.select({ resourceId: jawafResourceService.resourceId, serviceId: jawafResourceService.serviceId }).from(jawafResourceService).where(eq(jawafResourceService.botId, bot.id)),
        db.select().from(jawafHours).where(eq(jawafHours.botId, bot.id)),
        db.select().from(jawafClosure).where(and(eq(jawafClosure.botId, bot.id), gte(jawafClosure.endsOn, nepalToday()))).orderBy(asc(jawafClosure.startsOn)).limit(200),
        db.select({ id: jawafBooking.serviceId, n: count() }).from(jawafBooking).where(eq(jawafBooking.botId, bot.id)).groupBy(jawafBooking.serviceId),
        db.select({ id: jawafBooking.resourceId, n: count() }).from(jawafBooking).where(eq(jawafBooking.botId, bot.id)).groupBy(jawafBooking.resourceId),
    ])
    const used = (rows: { id: string | null; n: number }[]) => new Map(rows.filter((r) => r.id).map((r) => [r.id as string, Number(r.n)]))
    const serviceN = used(serviceUse)
    const resourceN = used(resourceUse)

    const resourceRows: JawafResourceRow[] = resources.map((r) => {
        const own = hours.filter((h) => h.resourceId === r.id)
        return {
            id: r.id,
            name: r.name,
            kind: oneOf<JawafResourceKind>(JAWAF_RESOURCE_KINDS, r.kind, "staff"),
            active: r.active,
            sort: r.sort,
            serviceIds: links.filter((l) => l.resourceId === r.id).map((l) => l.serviceId),
            hours: own.length ? toWeek(own) : null,
            bookings: resourceN.get(r.id) ?? 0,
        }
    })

    return {
        botId: bot.id,
        bookingsEnabled: bot.bookingsEnabled,
        bookingMode: oneOf<JawafBookingMode>(JAWAF_BOOKING_MODES, bot.bookingMode, "hold"),
        services: services.map((s) => ({
            id: s.id, name: s.name, minutes: s.minutes, atOnce: s.atOnce, priceMinor: s.priceMinor, active: s.active, sort: s.sort, bookings: serviceN.get(s.id) ?? 0,
        })),
        resources: resourceRows,
        hours: toWeek(hours.filter((h) => h.resourceId === null)),
        closures: closures.map((c) => ({ id: c.id, startsOn: c.startsOn, endsOn: c.endsOn, reason: c.reason, resourceId: c.resourceId })),
    }
}

/** The business's own hours rows (resource_id is null), for the replace in the actions. */
export const businessHoursWhere = (botId: string) => and(eq(jawafHours.botId, botId), isNull(jawafHours.resourceId))
