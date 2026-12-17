import { z } from "zod"
import { JAWAF_BOOKING_MODES, JAWAF_RESOURCE_KINDS } from "@repo/boli/jawaf"
import { jawafIdSchema } from "./jawaf"

/**
 * Settings > Bookings inputs (actions/jawaf-booking-setup.action.ts). Browser-safe, so the sheets check the same rules
 * before Save. Plan: plan/main/jawaf/jawaf-voice.md task 10. Messages are plain sentences a person can act on.
 */

export const JAWAF_SERVICE_AT_ONCE_MAX = 500
export const JAWAF_SERVICE_MINUTES_MAX = 24 * 60
/** Rs 10,00,000 in paisa: far above any one booking, low enough to catch a typo. */
export const JAWAF_SERVICE_PRICE_MAX_MINOR = 100_000_000
export const JAWAF_SPANS_PER_DAY = 3
export const JAWAF_CLOSURE_REASON_MAX = 120

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/
const YMD = /^\d{4}-\d{2}-\d{2}$/

/** "HH:mm" -> minutes from midnight. */
export function hhmmToMinutes(v: string): number {
    const [h = 0, m = 0] = v.split(":").map(Number)
    return h * 60 + m
}

/** Minutes from midnight -> "HH:mm". The end of the day (1440) shows as 23:59, the last time a picker can hold. */
export function minutesToHhmm(n: number): string {
    const c = Math.max(0, Math.min(n, 1439))
    return `${String(Math.floor(c / 60)).padStart(2, "0")}:${String(c % 60).padStart(2, "0")}`
}

const name = (what: string) => z.string().trim().min(1, `Give the ${what} a name.`).max(80, `Keep the ${what}'s name under 80 characters.`)

export const jawafBookingSettingsSchema = z.object({
    botId: jawafIdSchema,
    bookingsEnabled: z.boolean(),
    bookingMode: z.enum(JAWAF_BOOKING_MODES),
})
export type JawafBookingSettingsInput = z.infer<typeof jawafBookingSettingsSchema>

export const jawafServiceSchema = z.object({
    botId: jawafIdSchema,
    id: jawafIdSchema.optional(),
    name: name("service"),
    minutes: z.number().int("Minutes must be a whole number.").min(1, "A service takes at least 1 minute.").max(JAWAF_SERVICE_MINUTES_MAX, "A service can take at most 24 hours."),
    atOnce: z.number().int("Use a whole number for how many at the same time.").min(1, "At least 1 at the same time.").max(JAWAF_SERVICE_AT_ONCE_MAX, `At most ${JAWAF_SERVICE_AT_ONCE_MAX} at the same time.`),
    priceMinor: z.number().int().min(0, "A price cannot be below zero.").max(JAWAF_SERVICE_PRICE_MAX_MINOR, "That price looks too high. Check the number.").nullable(),
    active: z.boolean(),
})
export type JawafServiceInput = z.infer<typeof jawafServiceSchema>

export const jawafHoursSpanSchema = z.object({
    open: z.string().regex(HHMM, "Pick an opening time."),
    close: z.string().regex(HHMM, "Pick a closing time."),
})

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export const jawafHoursDaySchema = z.object({
    weekday: z.number().int().min(0).max(6),
    spans: z.array(jawafHoursSpanSchema).max(JAWAF_SPANS_PER_DAY, `At most ${JAWAF_SPANS_PER_DAY} opening times a day.`),
}).superRefine((d, ctx) => {
    const day = DAY_NAMES[d.weekday] ?? "That day"
    const sorted = [...d.spans].sort((a, b) => hhmmToMinutes(a.open) - hhmmToMinutes(b.open))
    let lastClose = -1
    for (const s of sorted) {
        const open = hhmmToMinutes(s.open)
        const close = hhmmToMinutes(s.close)
        if (close <= open) { ctx.addIssue({ code: "custom", message: `${day}: the closing time must be after the opening time.` }); return }
        if (open < lastClose) { ctx.addIssue({ code: "custom", message: `${day}: two opening times overlap.` }); return }
        lastClose = close
    }
})
export type JawafHoursDayInput = z.infer<typeof jawafHoursDaySchema>

/** A full week: each weekday at most once. */
const week = z.array(jawafHoursDaySchema).max(7).refine((days) => new Set(days.map((d) => d.weekday)).size === days.length, "Each day can appear once.")

export const jawafBusinessHoursSchema = z.object({
    botId: jawafIdSchema,
    days: week,
})
export type JawafBusinessHoursInput = z.infer<typeof jawafBusinessHoursSchema>

export const jawafResourceSchema = z.object({
    botId: jawafIdSchema,
    id: jawafIdSchema.optional(),
    name: name("person or room"),
    kind: z.enum(JAWAF_RESOURCE_KINDS),
    active: z.boolean(),
    serviceIds: z.array(jawafIdSchema).max(200),
    /** Null = they keep the business hours. */
    hours: week.nullable(),
})
export type JawafResourceInput = z.infer<typeof jawafResourceSchema>

export const jawafReorderSchema = z.object({
    botId: jawafIdSchema,
    ids: z.array(jawafIdSchema).min(1).max(500),
})
export type JawafReorderInput = z.infer<typeof jawafReorderSchema>

export const jawafClosureSchema = z.object({
    botId: jawafIdSchema,
    startsOn: z.string().regex(YMD, "Pick the first day off."),
    endsOn: z.string().regex(YMD, "Pick the last day off."),
    reason: z.string().trim().max(JAWAF_CLOSURE_REASON_MAX, `Keep the reason under ${JAWAF_CLOSURE_REASON_MAX} characters.`),
    resourceId: jawafIdSchema.nullable(),
}).refine((c) => c.startsOn <= c.endsOn, { message: "The last day off cannot be before the first.", path: ["endsOn"] })
export type JawafClosureInput = z.infer<typeof jawafClosureSchema>

export const jawafSetupItemSchema = z.object({ botId: jawafIdSchema, id: jawafIdSchema })
export type JawafSetupItemInput = z.infer<typeof jawafSetupItemSchema>
