import "server-only"

import { asc, db, desc, eq, gte, sql } from "@repo/db"
import { fxRate, jawafBot, vendorPrice, vendorUsage, workspace } from "@repo/db/schema"
import {
    isVendorServiceId, monthBillMicro, VENDOR_SERVICE_IDS, VENDOR_SERVICES, type VendorCurrency, type VendorPriceTerms, type VendorServiceId,
} from "@repo/billing/vendor-services"
import { firecrawlCreditUsage, isFirecrawlConfigured } from "@repo/webdata"
import { fillNepalDays, nepalDayKeys, nepalDaySql, nepalDaysAgo, nepalStartOfMonth } from "./nepal-time"

/**
 * System > Costs (plan/repo/polish/jawaf-complete-round.md task G): what Boli PAYS its vendors. Server only, one
 * `db.batch` plus Firecrawl's balance API (a short timeout, in parallel). Reads never write.
 *
 * Money: vendor_usage.cost_micro is millionths of the vendor currency (USD, INR). Shown in NPR with INR and the original
 * beside it, converted with the fx_rate row in force at the time (a day's rate for the per-day chart, today's for this
 * month). The month's BILL per service (the band) is the price in force now: fee + units beyond the included ones; a
 * bot's share is the sum of its rows' cost (the unit rate, packages/billing/src/vendor-services.ts).
 */

const DAYS = 30
const FIRECRAWL_TIMEOUT_MS = 4000

/** Used only before any fx_rate row exists (the seed in packages/db/scripts/costs.sql has the same values). */
const FX_FALLBACK_E6: Record<FxPair, number> = { USD_NPR: 142_000_000, USD_INR: 88_750_000, INR_NPR: 1_600_000 }

type FxPair = "USD_NPR" | "USD_INR" | "INR_NPR"

/** An amount in micro-units of NPR and INR, and of the vendor's own currency. */
export interface CostMoney {
    nprMicro: number
    inrMicro: number
    originalMicro: number
    currency: VendorCurrency
}

export interface CostPriceRow extends VendorPriceTerms {
    id: string
    service: VendorServiceId
    currency: string
    effectiveFrom: string
    note: string | null
    createdAt: string
}

export interface CostFxRow {
    id: string
    pair: FxPair
    rateE6: number
    effectiveFrom: string
    note: string | null
    createdAt: string
}

export interface CostServiceMonth {
    id: VendorServiceId
    label: string
    vendor: string
    usedFor: string
    unit: { one: string; many: string }
    currency: VendorCurrency
    /** Units used this month (Nepal month). */
    units: number
    /** The price in force now (a vendor_price row, or the registry's list price when none is saved). */
    price: VendorPriceTerms & { saved: boolean; effectiveFrom: string | null }
    /** This month's bill at that price: fee + units beyond the included ones. */
    bill: CostMoney
}

export interface CostGroupRow {
    key: string
    botId: string | null
    botName: string | null
    workspaceId: string | null
    workspaceName: string | null
    /** Units per service this month. */
    units: Partial<Record<VendorServiceId, number>>
    cost: { nprMicro: number; inrMicro: number }
}

export type FirecrawlBalance =
    | { state: "ok"; remaining: number; plan: number; periodEnd: string | null }
    | { state: "off" }
    | { state: "error" }

export interface CostsData {
    monthStart: string
    services: CostServiceMonth[]
    total: { nprMicro: number; inrMicro: number }
    /** Last 30 Nepal days, the usage cost per day in NPR (micro) and INR (micro). */
    daily: { day: string; nprMicro: number; inrMicro: number }[]
    last30: { nprMicro: number; inrMicro: number }
    /** This month, per bot (rows with no bot are one "No bot" row). */
    byBot: CostGroupRow[]
    prices: CostPriceRow[]
    fx: CostFxRow[]
    /** The rates in force now, e6. */
    fxNow: Record<FxPair, number>
    firecrawl: FirecrawlBalance
    checkedAt: string
}

// ─── money ───────────────────────────────────────────────────────────────────────────────────────────────────────

function rateAt(fx: CostFxRow[], pair: FxPair, at: number): number {
    // fx is ordered by effective_from ascending; before the first row the first row applies.
    let found: number | null = null
    for (const r of fx) {
        if (r.pair !== pair) continue
        if (found === null || Date.parse(r.effectiveFrom) <= at) found = r.rateE6
        else break
    }
    return found ?? FX_FALLBACK_E6[pair]
}

function convert(fx: CostFxRow[], micro: number, from: string, at: number): { nprMicro: number; inrMicro: number } {
    if (from === "NPR") return { nprMicro: micro, inrMicro: Math.round((micro * 1_000_000) / rateAt(fx, "INR_NPR", at)) }
    if (from === "INR") return { nprMicro: Math.round((micro * rateAt(fx, "INR_NPR", at)) / 1_000_000), inrMicro: micro }
    // USD (every other vendor currency is added here with its pairs).
    return {
        nprMicro: Math.round((micro * rateAt(fx, "USD_NPR", at)) / 1_000_000),
        inrMicro: Math.round((micro * rateAt(fx, "USD_INR", at)) / 1_000_000),
    }
}

function money(fx: CostFxRow[], micro: number, currency: VendorCurrency, at: number): CostMoney {
    return { ...convert(fx, micro, currency, at), originalMicro: micro, currency }
}

function priceNow(prices: CostPriceRow[], service: VendorServiceId, at: number): CostServiceMonth["price"] {
    // prices are ordered by effective_from descending.
    const row = prices.find((p) => p.service === service && Date.parse(p.effectiveFrom) <= at)
    if (row) return { ...pick(row), saved: true, effectiveFrom: row.effectiveFrom }
    return { ...VENDOR_SERVICES[service].listPrice, saved: false, effectiveFrom: null }
}

function pick(t: VendorPriceTerms): VendorPriceTerms {
    return { planName: t.planName, monthlyFeeMicro: t.monthlyFeeMicro, includedUnits: t.includedUnits, extraPriceMicro: t.extraPriceMicro, extraPerUnits: t.extraPerUnits }
}

// ─── Firecrawl balance ───────────────────────────────────────────────────────────────────────────────────────────

async function readFirecrawl(): Promise<FirecrawlBalance> {
    if (!isFirecrawlConfigured()) return { state: "off" }
    try {
        const u = await firecrawlCreditUsage({ timeoutMs: FIRECRAWL_TIMEOUT_MS })
        return { state: "ok", remaining: Number(u.remainingCredits ?? 0), plan: Number(u.planCredits ?? 0), periodEnd: u.billingPeriodEnd ?? null }
    } catch (err) {
        console.error("[costs] Firecrawl balance:", err instanceof Error ? err.message : err)
        return { state: "error" }
    }
}

// ─── loader ──────────────────────────────────────────────────────────────────────────────────────────────────────

export async function loadCostsData(): Promise<CostsData> {
    const now = new Date()
    const at = now.getTime()
    const monthStart = nepalStartOfMonth(now)
    const since = nepalDaysAgo(now, DAYS)
    const day = nepalDaySql(sql`${vendorUsage.createdAt}`)

    const [batch, firecrawl] = await Promise.all([
        db.batch([
            db.select({ service: vendorUsage.service, units: sql<string>`coalesce(sum(${vendorUsage.units}), 0)` })
                .from(vendorUsage).where(gte(vendorUsage.createdAt, monthStart)).groupBy(vendorUsage.service),
            db.select({ day, currency: vendorUsage.currency, cost: sql<string>`coalesce(sum(${vendorUsage.costMicro}), 0)` })
                .from(vendorUsage).where(gte(vendorUsage.createdAt, since)).groupBy(day, vendorUsage.currency),
            db.select({
                botId: vendorUsage.botId, botName: jawafBot.name, workspaceId: vendorUsage.workspaceId, workspaceName: workspace.name,
                service: vendorUsage.service, currency: vendorUsage.currency,
                units: sql<string>`coalesce(sum(${vendorUsage.units}), 0)`, cost: sql<string>`coalesce(sum(${vendorUsage.costMicro}), 0)`,
            })
                .from(vendorUsage)
                .leftJoin(jawafBot, eq(jawafBot.id, vendorUsage.botId))
                .leftJoin(workspace, eq(workspace.id, vendorUsage.workspaceId))
                .where(gte(vendorUsage.createdAt, monthStart))
                .groupBy(vendorUsage.botId, jawafBot.name, vendorUsage.workspaceId, workspace.name, vendorUsage.service, vendorUsage.currency),
            db.select().from(vendorPrice).orderBy(desc(vendorPrice.effectiveFrom), desc(vendorPrice.createdAt)),
            db.select().from(fxRate).orderBy(asc(fxRate.effectiveFrom), asc(fxRate.createdAt)),
        ]),
        readFirecrawl(),
    ])
    const [monthUnits, dailyRows, botRows, priceRows, fxRows] = batch

    const prices: CostPriceRow[] = priceRows.filter((p) => isVendorServiceId(p.service)).map((p) => ({
        id: p.id, service: p.service as VendorServiceId, planName: p.planName, currency: p.currency,
        monthlyFeeMicro: Number(p.monthlyFeeMicro), includedUnits: p.includedUnits, extraPriceMicro: Number(p.extraPriceMicro),
        extraPerUnits: p.extraPerUnits, effectiveFrom: p.effectiveFrom.toISOString(), note: p.note, createdAt: p.createdAt.toISOString(),
    }))
    const fx: CostFxRow[] = fxRows.flatMap((r) => {
        const pair = `${r.base}_${r.quote}`
        if (pair !== "USD_NPR" && pair !== "USD_INR" && pair !== "INR_NPR") return []
        return [{ id: r.id, pair, rateE6: Number(r.rateE6), effectiveFrom: r.effectiveFrom.toISOString(), note: r.note, createdAt: r.createdAt.toISOString() }]
    })

    const unitsBy = new Map(monthUnits.map((r) => [r.service, Number(r.units)]))
    const services: CostServiceMonth[] = VENDOR_SERVICE_IDS.map((id) => {
        const def = VENDOR_SERVICES[id]
        const units = unitsBy.get(id) ?? 0
        const price = priceNow(prices, id, at)
        return {
            id, label: def.label, vendor: def.vendor, usedFor: def.usedFor, unit: def.unit, currency: def.currency, units, price,
            bill: money(fx, monthBillMicro(price, units), def.currency, at),
        }
    })
    const total = services.reduce((s, x) => ({ nprMicro: s.nprMicro + x.bill.nprMicro, inrMicro: s.inrMicro + x.bill.inrMicro }), { nprMicro: 0, inrMicro: 0 })

    // Per day: each day's rows converted at that day's rate (noon of the Nepal day).
    const keys = nepalDayKeys(DAYS, now)
    const npr = new Map<string, number>()
    const inr = new Map<string, number>()
    for (const r of dailyRows) {
        const c = convert(fx, Number(r.cost), r.currency, Date.parse(`${r.day}T06:15:00Z`))
        npr.set(r.day, (npr.get(r.day) ?? 0) + c.nprMicro)
        inr.set(r.day, (inr.get(r.day) ?? 0) + c.inrMicro)
    }
    const nprDays = fillNepalDays(keys, [...npr].map(([d, value]) => ({ day: d, value })))
    const daily = nprDays.map((d) => ({ day: d.day, nprMicro: d.value, inrMicro: inr.get(d.day) ?? 0 }))
    const last30 = daily.reduce((s, d) => ({ nprMicro: s.nprMicro + d.nprMicro, inrMicro: s.inrMicro + d.inrMicro }), { nprMicro: 0, inrMicro: 0 })

    const groups = new Map<string, CostGroupRow>()
    for (const r of botRows) {
        if (!isVendorServiceId(r.service)) continue
        const key = r.botId ?? `none:${r.workspaceId ?? ""}`
        const g = groups.get(key) ?? {
            key, botId: r.botId, botName: r.botName, workspaceId: r.workspaceId, workspaceName: r.workspaceName, units: {}, cost: { nprMicro: 0, inrMicro: 0 },
        }
        g.units[r.service] = (g.units[r.service] ?? 0) + Number(r.units)
        const c = convert(fx, Number(r.cost), r.currency, at)
        g.cost = { nprMicro: g.cost.nprMicro + c.nprMicro, inrMicro: g.cost.inrMicro + c.inrMicro }
        groups.set(key, g)
    }
    const byBot = [...groups.values()].sort((a, b) => b.cost.nprMicro - a.cost.nprMicro)

    return {
        monthStart: monthStart.toISOString(),
        services,
        total,
        daily,
        last30,
        byBot,
        prices,
        fx,
        fxNow: { USD_NPR: rateAt(fx, "USD_NPR", at), USD_INR: rateAt(fx, "USD_INR", at), INR_NPR: rateAt(fx, "INR_NPR", at) },
        firecrawl,
        checkedAt: now.toISOString(),
    }
}
