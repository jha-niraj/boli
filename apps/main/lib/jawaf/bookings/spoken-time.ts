// Loose days, times and phone numbers as a caller says them and the agent passes them on (generalised from Relay's
// spoken-time): ISO, "tomorrow", "next Friday", "16 December", "bholi bihana", "parsi 3 baje", "आइतबार", Devanagari
// digits. Always read against the business's today (Nepal). What cannot be read is null, never a guess. A PLAIN module.
import { addDays, isRealDate, weekdayOf } from "./nepal-time"

/** Devanagari, Bengali, Gurmukhi, Gujarati, Odia, Tamil, Telugu, Kannada and Malayalam digits -> 0-9. */
const INDIC_ZEROS = [0x0966, 0x09e6, 0x0a66, 0x0ae6, 0x0b66, 0x0be6, 0x0c66, 0x0ce6, 0x0d66]
export const plainDigits = (s: string): string => Array.from(s.normalize("NFC"), (ch) => {
    const c = ch.codePointAt(0) ?? 0
    const zero = INDIC_ZEROS.find((z) => c >= z && c <= z + 9)
    return zero === undefined ? ch : String(c - zero)
}).join("")
const plain = (s: string) => plainDigits(s).toLowerCase().replace(/\s+/g, " ").trim()

const words = (s: string) => s.split(/[\s,]+/).map((w) => w.replace(/[.!?।]+$/, "")).filter(Boolean)

const TODAY = ["today", "tonight", "now", "aaj", "aaja", "aja", "aajai", "aile", "aaile", "आज", "आजै"]
/** "kal" is also yesterday in Hindi; nobody books a visit for yesterday. */
const TOMORROW = ["tomorrow", "tmrw", "tmr", "bholi", "bholli", "voli", "kal", "भोलि", "भोली", "कल"]
const DAY_AFTER = ["parsi", "parshi", "parsui", "parso", "parson", "पर्सि", "पर्सी", "परसों", "परसो"]
const WEEKDAY_WORDS: string[][] = [
    ["sun", "sunday", "aaitabar", "aitabar", "aaitabaar", "aitbar", "ravivar", "raviwar", "आइतबार", "आईतबार", "रविवार"],
    ["mon", "monday", "sombar", "sombaar", "somvar", "somwar", "सोमबार", "सोमवार"],
    ["tue", "tues", "tuesday", "mangalbar", "mangalbaar", "mangalvar", "mangalwar", "मंगलबार", "मङ्गलबार", "मंगलवार"],
    ["wed", "wednesday", "budhabar", "budhbar", "budhabaar", "budhvar", "budhwar", "बुधबार", "बुधवार"],
    ["thu", "thur", "thurs", "thursday", "bihibar", "bihibaar", "bihivar", "guruvar", "guruwar", "बिहीबार", "बिहिबार", "गुरुवार"],
    ["fri", "friday", "sukrabar", "shukrabar", "sukrabaar", "shukravar", "shukrawar", "शुक्रबार", "शुक्रवार"],
    ["sat", "saturday", "sanibar", "shanibar", "sanibaar", "shanivar", "shaniwar", "शनिबार", "शनिवार"],
]
const NEXT_WORDS = ["next", "arko", "aarko", "अर्को", "aagami", "आगामी"]
const MONTH_NAMES = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"]
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)"

const iso = (y: number, m: number, d: number) => {
    const s = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`
    return isRealDate(s) ? s : null
}

/** A day without a year: this year's, unless it has gone by and next year's is close (asked in December for January). */
function withoutYear(today: string, m: number, d: number): string | null {
    const y = Number(today.slice(0, 4))
    const here = iso(y, m, d)
    if (here && here >= today) return here
    const next = iso(y + 1, m, d)
    return next && next <= addDays(today, 180) ? next : here
}

/** A day as said -> `YYYY-MM-DD` (Gregorian, Nepal's calendar day), or null. Bikram Sambat dates are not read. */
export function readDate(raw: string, today: string): string | null {
    const s = plain(raw)
    if (!s) return null
    let m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
    if (m) return iso(Number(m[1]), Number(m[2]), Number(m[3]))
    // Day first, as Nepal writes it.
    m = /\b(\d{1,2})[/.-](\d{1,2})(?:[/.-](\d{4}|\d{2}))?\b/.exec(s)
    if (m) {
        const [d, mo] = [Number(m[1]), Number(m[2])]
        return m[3] ? iso(m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]), mo, d) : withoutYear(today, mo, d)
    }
    const dm = new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?: of)? ${MONTH}\\b,?(?: (\\d{4}))?`).exec(s)
    const md = dm ? null : new RegExp(`\\b${MONTH} (\\d{1,2})(?:st|nd|rd|th)?\\b,?(?: (\\d{4}))?`).exec(s)
    const named = dm ? { d: dm[1], mo: dm[2], y: dm[3] } : md ? { d: md[2], mo: md[1], y: md[3] } : null
    if (named) {
        const mo = MONTH_NAMES.indexOf((named.mo ?? "").slice(0, 3)) + 1
        return named.y ? iso(Number(named.y), mo, Number(named.d)) : withoutYear(today, mo, Number(named.d))
    }
    const w = words(s)
    const has = (list: string[]) => w.some((x) => list.includes(x))
    if (s.includes("day after tomorrow") || has(DAY_AFTER)) return addDays(today, 2)
    if (w.includes("yesterday") || w.includes("hijo") || w.includes("हिजो")) return addDays(today, -1)
    if (has(TOMORROW)) return addDays(today, 1)
    const wanted = WEEKDAY_WORDS.findIndex(has)
    if (wanted >= 0) {
        const ahead = (wanted - weekdayOf(today) + 7) % 7
        return addDays(today, ahead === 0 && has(NEXT_WORDS) ? 7 : ahead)
    }
    if (has(TODAY)) return today
    m = /\b(?:in|after) (\d{1,2}) days?\b/.exec(s) ?? /\b(\d{1,2}) (?:din|दिन) (?:pachhi|pachi|paxi|पछि)/.exec(s)
    if (m) return addDays(today, Number(m[1]))
    if (/\bnext week\b/.test(s) || /\b(arko|aarko) (hapta|haptaa)\b/.test(s) || s.includes("अर्को हप्ता")) return addDays(today, 7 - weekdayOf(today))
    m = /^(?:the )?(\d{1,2})(?:st|nd|rd|th|gate|गते)?$/.exec(s) ?? /^(\d{1,2}) (?:gate|गते)$/.exec(s)
    if (m) {
        const d = Number(m[1])
        const [y, mo] = [Number(today.slice(0, 4)), Number(today.slice(5, 7))]
        const here = iso(y, mo, d)
        return here && here >= today ? here : iso(mo === 12 ? y + 1 : y, (mo % 12) + 1, d)
    }
    return null
}

export type DayPart = "morning" | "afternoon" | "evening"
/** Minutes since midnight each part covers. */
export const PART_SPAN: Record<DayPart, [number, number]> = { morning: [0, 720], afternoon: [720, 960], evening: [960, 1440] }
/** `at` lists what "6" may mean, most literal first; the business's hours decide between them. */
export type SpokenTime = { kind: "any" } | { kind: "part"; part: DayPart } | { kind: "at"; minutes: number[] }

const PART_WORDS: [DayPart, string[]][] = [
    ["morning", ["morning", "bihana", "bihan", "biyana", "बिहान", "subah", "savere", "सुबह", "सवेरे"]],
    ["afternoon", ["afternoon", "diuso", "diuuso", "diunso", "दिउँसो", "दिउसो", "dopahar", "दोपहर", "after lunch", "khana pachhi"]],
    ["evening", ["evening", "night", "beluka", "belka", "बेलुका", "बेलुकी", "sanjh", "saanjh", "साँझ", "raati", "rati", "राति", "shaam", "sham", "शाम", "raat", "रात"]],
]
const ANY_TIME = ["any", "anytime", "any time", "whenever", "flexible", "no preference", "earliest", "first available", "jati bela", "jaile pani", "जुनसुकै", "jun sukai", "kabhi bhi", "कभी भी", "koi bhi"]
const NUMBER_WORDS: Record<string, string> = {
    one: "1", two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12", fifteen: "15", thirty: "30",
    // Romanized Nepali: "tin baje", "char baje".
    ek: "1", dui: "2", tin: "3", teen: "3", char: "4", chaar: "4", panch: "5", paanch: "5", chha: "6", saat: "7", aath: "8", nau: "9", das: "10", egara: "11", eghara: "11", bara: "12", barha: "12",
}

/** A time as said -> what it may mean, or null. "3 baje", "साढे ४ बजे", "bihana 10", "6:30 pm", "beluka". */
export function readTime(raw: string): SpokenTime | null {
    const s = plain(raw).replace(/[a-z]+/g, (w) => NUMBER_WORDS[w] ?? w)
    if (!s) return { kind: "any" }
    const part = PART_WORDS.find(([, list]) => list.some((w) => s.includes(w)))?.[0]
    // A whole ISO moment: its wall clock.
    const stamp = /t(\d{2}):(\d{2})/.exec(s)
    const m = stamp ?? /(?:^|[^\d])(\d{1,2})(?:(?:\s*[:.]\s*|\s+)(\d{2}))?(?::\d{2})?\s*([ap])?(?:\.?m\b)?/.exec(s)
    if (m) {
        let h = Number(m[1])
        let min = Number(m[2] ?? 0)
        if (h > 23 || min > 59) return null
        if (/\b(half past|sad+he|saadhe|sadhe)\b|साढे|साढ़े/.test(s)) min += 30
        else if (/\b(quarter past|sa[vw]a)\b|सवा/.test(s)) min += 15
        else if (/\b(quarter to|paune|pauney)\b|पौने/.test(s)) min -= 15
        if (min < 0) { h -= 1; min += 60 }
        const half = m[3] ?? (part === "morning" ? "a" : part ? "p" : null)
        if (stamp || h === 0 || h > 12) return { kind: "at", minutes: [h * 60 + min] }
        // "12 at night" is nobody's booking; 12 is always noon here.
        if (h === 12) return { kind: "at", minutes: [720 + min] }
        if (half === "p") h += 12
        return { kind: "at", minutes: half ? [h * 60 + min] : [h * 60 + min, (h + 12) * 60 + min] }
    }
    if (/\b(dedh|derh)\b|डेढ/.test(s)) return { kind: "at", minutes: [13 * 60 + 30] }
    if (/\b(dhai|adhai|addhai)\b|ढाई|अढाई/.test(s)) return { kind: "at", minutes: [14 * 60 + 30] }
    if (/\b(noon|midday)\b|मध्यान्ह/.test(s)) return { kind: "at", minutes: [720] }
    if (part) return { kind: "part", part }
    return ANY_TIME.some((w) => s.includes(w)) ? { kind: "any" } : null
}

/**
 * A phone number as said or typed -> how Jawaf stores it: a Nepal mobile as its 10 digits (98/97..., with or without
 * +977, Devanagari digits read), else a full international number, else null.
 */
export function readPhone(raw: string | null | undefined): string | null {
    const s = plainDigits(raw ?? "").trim()
    if (!s) return null
    const compact = s.replace(/[\s\-().]/g, "")
    const nepal = compact.replace(/^(\+|00)?977/, "").replace(/^0(?=9[78])/, "")
    if (/^9[78]\d{8}$/.test(nepal)) return nepal
    const intl = compact.replace(/^00/, "+")
    return /^\+[1-9]\d{7,14}$/.test(intl) ? intl : null
}
