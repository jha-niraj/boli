/** System > Costs: query keys and money formatting shared by the screens (client-safe, no database). */

export const COSTS_KEYS = {
    all: ["costs"] as const,
    data: ["costs", "data"] as const,
}

export const COST_TABS = ["overview", "prices"] as const
export type CostTab = (typeof COST_TABS)[number]

const TWO = new Intl.NumberFormat("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const WHOLE = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 })
const SIX = new Intl.NumberFormat("en-US", { maximumFractionDigits: 6 })

/** Millionths of a currency -> "NPR 1,234.56"; under one hundredth, "under NPR 0.01"; zero, "NPR 0". */
export function fmtMicro(micro: number, currency: string): string {
    if (micro === 0) return `${currency} 0`
    const v = micro / 1_000_000
    if (Math.abs(v) < 0.01) return `under ${currency} 0.01`
    return `${currency} ${Math.abs(v) >= 1000 ? WHOLE.format(v) : TWO.format(v)}`
}

/** A price figure exactly as stored (up to 6 decimals): 5000 micro USD -> "USD 0.005". */
export function fmtPriceMicro(micro: number, currency: string): string {
    return `${currency} ${SIX.format(micro / 1_000_000)}`
}

/** Micro -> the plain decimal an input shows ("19.5"). */
export function microToInput(micro: number): string {
    const whole = Math.trunc(micro / 1_000_000)
    const frac = String(micro % 1_000_000).padStart(6, "0").replace(/0+$/, "")
    return frac ? `${whole}.${frac}` : String(whole)
}

/** A rate stored times 1e6 -> "142.35". */
export function fmtRate(rateE6: number): string {
    return SIX.format(rateE6 / 1_000_000)
}

export const FX_PAIR_LABEL: Record<string, string> = { USD_NPR: "USD to NPR", USD_INR: "USD to INR", INR_NPR: "INR to NPR" }

/** A UTC instant -> the Nepal day it falls on, YYYY-MM-DD (for the date picker). */
export function nepalDayOf(iso: string): string {
    return new Date(Date.parse(iso) + (5 * 60 + 45) * 60 * 1000).toISOString().slice(0, 10)
}

/** Today as a Nepal day, YYYY-MM-DD. */
export function nepalToday(): string {
    return nepalDayOf(new Date().toISOString())
}
