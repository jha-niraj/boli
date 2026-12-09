import { API_KEY_PREFIX, BOLI_CHAT, costMicro, formatCredits, maskKey } from "@repo/boli"

/*
 * Illustrative data for the real-UI mock-ups on the public pages (plan/web/site/site-redesign-hearagent.md). None of it
 * is a customer, a review or a measured figure: it is a believable month for ONE account, and every rupee in it is worked
 * out from the real price in @repo/boli, so the mock-ups never drift from the price list. Deterministic on purpose (no
 * Math.random, no Date): the server and the browser must draw the same thing.
 */

/** A sample month of API use: request count, token split, and the spend those tokens cost at today's price. */
const INPUT = 820_000
const OUTPUT = 380_000
const SPENT_MICRO = costMicro(BOLI_CHAT, INPUT, OUTPUT)

export const SAMPLE_USAGE = {
    requests: 1284,
    inputTokens: INPUT,
    outputTokens: OUTPUT,
    /** "1.2M" */
    tokensLabel: `${((INPUT + OUTPUT) / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: 1 })}M`,
    spentMicro: SPENT_MICRO,
    /** Credits with 2 decimals ("3.92"); 1 credit = Rs 1. */
    spentCredits: formatCredits(SPENT_MICRO),
    activeDays: 22,
    days: 30,
} as const

/** Thirty days of activity, 0-5 (the last eight days of the month have not happened yet). */
export const SAMPLE_DAYS: readonly number[] = Array.from({ length: SAMPLE_USAGE.days }, (_, i) => (i >= SAMPLE_USAGE.activeDays ? 0 : 1 + ((i * 7 + 3) % 5)))

/** Bar heights in percent for a 30-day chart (today = the last active day). */
export const SAMPLE_BARS: readonly number[] = Array.from({ length: SAMPLE_USAGE.days }, (_, i) => (i >= SAMPLE_USAGE.activeDays ? 4 : 18 + ((i * 13) % 70)))

/** Masked keys the way the Keys page shows them (`boli_sk_` + 8 characters, then a mask). */
export const SAMPLE_KEYS: readonly { name: string; key: string; used: string }[] = [
    { name: "Production", key: maskKey(`${API_KEY_PREFIX}a91f3c07`), used: "Used 2 min ago" },
    { name: "Staging", key: maskKey(`${API_KEY_PREFIX}07cd8e12`), used: "Used yesterday" },
    { name: "Laptop", key: maskKey(`${API_KEY_PREFIX}5be2d940`), used: "Never used" },
]

/** Kura sample turns (Romanized Nepali, the way people type it). Illustrative, not a real conversation. */
export const SAMPLE_KURA = {
    history: ["Meeting agenda", "Dashain leave email", "SQL for sales"],
    ask: "malai bholi ko team meeting ko agenda chahiyo, 30 min ko",
    answer: ["Huncha! 30 minute ko agenda:", "1. Pichhillo hapta ko update (5 min)", "2. Yo hapta ko kaam baadfaad (15 min)", "3. Problem ra help chahine kura (10 min)"],
    leaveAsk: "Dashain bida ko lagi manager lai email lekhdinu, formal English ma",
    leaveAnswer: "Subject: Leave request for Dashain. Dear Sir, I would like to request leave from Ashwin 25 to Kartik 2 to celebrate Dashain with my family...",
} as const

/**
 * Jawaf Insights rows for the owner's own pilot business (Gurukul HQ - the one business name the mock-ups may show).
 * "answered" false = still waiting for an answer from the owner.
 */
export const SAMPLE_JAWAF = {
    business: "Gurukul HQ",
    questions: [
        { q: "Admission kahile khulcha?", asked: 12, answered: true },
        { q: "Fee structure kati ho?", asked: 9, answered: true },
        { q: "Hostel facility cha?", asked: 4, answered: false },
    ],
} as const
