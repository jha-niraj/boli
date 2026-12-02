"use server"

/**
 * System > Costs (plan/repo/polish/jawaf-complete-round.md task G): the client refetch, and saving a vendor price or an
 * exchange rate. A save is a new row in force from a Nepal day (history kept, so an old month keeps its price); saving
 * the same service + day again corrects that row. A saved price re-prices the usage rows inside its window (from its
 * day up to the next saved price), so a corrected price fixes the per-day chart and the per-bot table too.
 * Reads need `system` read; saves `system` write; every save is audited.
 */
import { and, db, eq, gt, sql } from "@repo/db"
import { adminAuditLog, fxRate, vendorPrice, vendorUsage } from "@repo/db/schema"
import { failWith, fail, ok, type ActionResult } from "@repo/errors"
import { VENDOR_SERVICES, type VendorServiceId } from "@repo/billing/vendor-services"
import { fxRateSchema, vendorPriceSchema, type FxRateInput, type VendorPriceInput } from "@/schemas/costs"
import { loadCostsData, type CostsData } from "@/lib/costs-data"
import { NEPAL_OFFSET_MS } from "@/lib/nepal-time"
import { requireAdminAction } from "./guard"

/** "19.50" -> 19500000 (string arithmetic: no float rounding). The schema has already checked the shape. */
function toMicro(value: string): number {
    const [whole = "0", frac = ""] = value.trim().split(".")
    return Number(whole) * 1_000_000 + Number(frac.padEnd(6, "0").slice(0, 6))
}

/** A YYYY-MM-DD Nepal day -> the UTC instant it starts. */
function nepalDayStart(day: string): Date {
    const [y, m, d] = day.split("-").map(Number)
    return new Date(Date.UTC(y!, m! - 1, d!) - NEPAL_OFFSET_MS)
}

export async function getCostsData(): Promise<ActionResult<CostsData>> {
    try {
        await requireAdminAction("system", "read")
        return ok(await loadCostsData())
    } catch (err) {
        return fail(err, "costs.load")
    }
}

export async function saveVendorPrice(input: VendorPriceInput): Promise<ActionResult<{ repriced: number }>> {
    try {
        const admin = await requireAdminAction("system", "write")
        const parsed = vendorPriceSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the price")
        const v = parsed.data
        const service = v.service as VendorServiceId
        const def = VENDOR_SERVICES[service]
        const from = nepalDayStart(v.effectiveFrom)
        const terms = {
            planName: v.planName,
            monthlyFeeMicro: toMicro(v.monthlyFee),
            includedUnits: v.includedUnits,
            extraPriceMicro: toMicro(v.extraPrice),
            extraPerUnits: v.extraPerUnits,
        }
        if (terms.monthlyFeeMicro === 0 && terms.extraPriceMicro === 0) return failWith("validation", "Enter a monthly fee or a price for extra units.")

        const [row] = await db.insert(vendorPrice)
            .values({ service, currency: def.currency, ...terms, effectiveFrom: from, note: v.note || null, createdById: admin.id })
            .onConflictDoUpdate({
                target: [vendorPrice.service, vendorPrice.effectiveFrom],
                set: { ...terms, currency: def.currency, note: v.note || null, createdById: admin.id, createdAt: new Date() },
            })
            .returning({ id: vendorPrice.id })

        // Re-price the rows this price now covers: from its day up to the next saved price (if any).
        const [next] = await db.select({ at: vendorPrice.effectiveFrom }).from(vendorPrice)
            .where(and(eq(vendorPrice.service, service), gt(vendorPrice.effectiveFrom, from)))
            .orderBy(vendorPrice.effectiveFrom).limit(1)
        const cost = terms.includedUnits > 0 && terms.monthlyFeeMicro > 0
            ? sql`round(${vendorUsage.units}::numeric * ${terms.monthlyFeeMicro}::numeric / ${terms.includedUnits}::numeric)::bigint`
            : sql`round(${vendorUsage.units}::numeric * ${terms.extraPriceMicro}::numeric / ${Math.max(1, terms.extraPerUnits)}::numeric)::bigint`
        const repriced = await db.update(vendorUsage)
            .set({ costMicro: cost })
            .where(and(
                eq(vendorUsage.service, service),
                sql`${vendorUsage.createdAt} >= ${from.toISOString()}::timestamp`,
                next ? sql`${vendorUsage.createdAt} < ${next.at.toISOString()}::timestamp` : undefined,
            ))
            .returning({ id: vendorUsage.id })

        await db.insert(adminAuditLog).values({
            adminId: admin.id, module: "system", action: "UPDATE", resourceType: "VendorPrice", resourceId: row?.id ?? service,
            description: `Set the ${def.label} price (${terms.planName}) from ${v.effectiveFrom}`,
            changes: { service, ...terms, effectiveFrom: v.effectiveFrom }, metadata: { repriced: repriced.length },
        })
        return ok({ repriced: repriced.length })
    } catch (err) {
        return fail(err, "costs.price.save")
    }
}

export async function saveFxRate(input: FxRateInput): Promise<ActionResult<{ saved: true }>> {
    try {
        const admin = await requireAdminAction("system", "write")
        const parsed = fxRateSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the rate")
        const v = parsed.data
        const [base, quote] = v.pair.split("_") as [string, string]
        const rateE6 = toMicro(v.rate)
        if (rateE6 <= 0) return failWith("validation", "The rate must be more than 0.")
        const from = nepalDayStart(v.effectiveFrom)
        const [row] = await db.insert(fxRate)
            .values({ base, quote, rateE6, effectiveFrom: from, note: v.note || null, createdById: admin.id })
            .onConflictDoUpdate({
                target: [fxRate.base, fxRate.quote, fxRate.effectiveFrom],
                set: { rateE6, note: v.note || null, createdById: admin.id, createdAt: new Date() },
            })
            .returning({ id: fxRate.id })
        await db.insert(adminAuditLog).values({
            adminId: admin.id, module: "system", action: "UPDATE", resourceType: "FxRate", resourceId: row?.id ?? v.pair,
            description: `Set ${base} to ${quote} at ${v.rate} from ${v.effectiveFrom}`,
            changes: { pair: v.pair, rate: v.rate, effectiveFrom: v.effectiveFrom },
        })
        return ok({ saved: true })
    } catch (err) {
        return fail(err, "costs.fx.save")
    }
}
