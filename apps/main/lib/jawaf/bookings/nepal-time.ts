// Nepal wall-clock dates and times for bookings (generalised from Relay's clinic-time). A PLAIN module: the server, the
// in-call tools and the Bookings page all use it. A date is `YYYY-MM-DD` and a time of day is minutes since midnight,
// both on the business's clock (Asia/Kathmandu, UTC+05:45, no daylight saving). Only `toInstant` makes a stored instant.

export const NEPAL_TZ = "Asia/Kathmandu"
/** +05:45 all year: Nepal has no clock changes, so a fixed offset is exact. */
export const NEPAL_OFFSET_MINUTES = 5 * 60 + 45
const OFFSET_MS = NEPAL_OFFSET_MINUTES * 60_000

/** The Nepal date of an instant. */
export const nepalDate = (at: Date | string | number): string => new Date(new Date(at).getTime() + OFFSET_MS).toISOString().slice(0, 10)
/** Minutes since Nepal midnight of an instant. */
export function nepalMinutes(at: Date | string | number): number {
    const d = new Date(new Date(at).getTime() + OFFSET_MS)
    return d.getUTCHours() * 60 + d.getUTCMinutes()
}
/** The instant Nepal's clock shows `minutes` on `date`. */
export const toInstant = (date: string, minutes: number): Date => new Date(Date.parse(`${date}T00:00:00Z`) + minutes * 60_000 - OFFSET_MS)

export const isRealDate = (d: string): boolean => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return false
    const t = Date.parse(`${d}T00:00:00Z`)
    return !Number.isNaN(t) && new Date(t).toISOString().slice(0, 10) === d
}
export const addDays = (date: string, n: number): string => new Date(Date.parse(`${date}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
export const daysBetween = (from: string, to: string): number => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000)
/** 0 Sunday ... 6 Saturday, the `weekday` of jawaf_hours. */
export const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay()
/** The Sunday of that date's week (Nepal's week starts on Sunday). */
export const weekStart = (date: string): string => addDays(date, -weekdayOf(date))

export const minutesOf = (hhmm: string): number => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5))
export const hhmm = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`
export const isHhmm = (s: string): boolean => /^([01]\d|2[0-3]):[0-5]\d$/.test(s)

/** How replies say a day or a time: English, or Nepali (Devanagari words, Latin digits, so the voice reads them well). */
export type SayLanguage = "en" | "ne"

/** "ne", "ne-IN", "nepali", "नेपाली" -> ne; anything else (or nothing) -> en. */
export function sayLanguage(raw: string | null | undefined): SayLanguage {
    const s = (raw ?? "").trim().toLowerCase()
    return /^(ne\b|ne-|nep)/.test(s) || s.includes("नेपाली") ? "ne" : "en"
}

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]
const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"]
const WEEKDAYS_NE = ["आइतबार", "सोमबार", "मंगलबार", "बुधबार", "बिहीबार", "शुक्रबार", "शनिबार"]
const MONTHS_NE = ["जनवरी", "फेब्रुअरी", "मार्च", "अप्रिल", "मे", "जुन", "जुलाई", "अगस्ट", "सेप्टेम्बर", "अक्टोबर", "नोभेम्बर", "डिसेम्बर"]

/** 1080 -> "6 pm", 1110 -> "6:30 pm"; Nepali: "बेलुका साढे 6 बजे". */
export function sayTime(minutes: number, lang: SayLanguage = "en"): string {
    const h = Math.floor(minutes / 60) % 24
    const m = minutes % 60
    if (lang === "en") return `${h % 12 || 12}${m ? `:${String(m).padStart(2, "0")}` : ""} ${h < 12 ? "am" : "pm"}`
    const part = h < 12 ? "बिहान" : h < 16 ? "दिउँसो" : h < 19 ? "बेलुका" : "राति"
    const twelve = (x: number) => x % 12 || 12
    if (m === 0) return `${part} ${twelve(h)} बजे`
    if (m === 30) return `${part} साढे ${twelve(h)} बजे`
    if (m === 15) return `${part} सवा ${twelve(h)} बजे`
    if (m === 45) return `${part} पौने ${twelve(h + 1)} बजे`
    return `${part} ${twelve(h)}:${String(m).padStart(2, "0")} बजे`
}

/** "Wednesday 16 December"; Nepali: "बुधबार, डिसेम्बर 16". */
export function sayDate(date: string, lang: SayLanguage = "en"): string {
    const day = Number(date.slice(8))
    const month = Number(date.slice(5, 7)) - 1
    return lang === "en" ? `${WEEKDAYS[weekdayOf(date)]} ${day} ${MONTHS[month]}` : `${WEEKDAYS_NE[weekdayOf(date)]}, ${MONTHS_NE[month]} ${day}`
}

/** "Wed 16 Dec" for tables. */
export const shortDate = (date: string): string => `${(WEEKDAYS[weekdayOf(date)] ?? "").slice(0, 3)} ${Number(date.slice(8))} ${(MONTHS[Number(date.slice(5, 7)) - 1] ?? "").slice(0, 3)}`
