/**
 * The vendor meter: one vendor_usage row per paid vendor call (admin System > Costs; plan
 * plan/repo/polish/jawaf-complete-round.md task G). Call it AFTER the vendor call returned, in the same request or job
 * step, and await it (or hand it to `after()` in a route): it never throws and never retries, so metering can neither
 * break nor hold up the real work - a failure is logged and the row is lost.
 *
 * One round trip: an INSERT ... SELECT that prices the row from the vendor_price row in force now (the registry's list
 * price when there is none). `ref` makes a retried call one row (Sarvam's job id); leave it out for calls that cost
 * again when repeated (a Firecrawl scrape).
 */
import { db, sql, type SQL } from '@repo/db'
import { unitCostMicro, VENDOR_SERVICES, type VendorServiceId } from './vendor-services'

export interface VendorUsageInput {
    service: VendorServiceId
    /** `scrape`, `map`, `ocr`, `stt`. */
    operation: string
    /** In the service's unit (credits, pages, seconds). Whole units; 0 or less writes nothing. */
    units: number
    workspaceId?: string | null
    botId?: string | null
    jobId?: string | null
    ref?: string | null
}

/**
 * The unit-rate cost of `units` from a vendor_price row aliased `p`. Mirrors unitCostMicro() in ./vendor-services.ts -
 * change both together.
 */
export function unitCostSql(units: SQL): SQL {
    return sql`case when p.included_units > 0 and p.monthly_fee_micro > 0
        then round(${units} * p.monthly_fee_micro::numeric / p.included_units)
        else round(${units} * p.extra_price_micro::numeric / greatest(p.extra_per_units, 1)) end`
}

export async function recordVendorUsage(input: VendorUsageInput): Promise<void> {
    try {
        const def = VENDOR_SERVICES[input.service]
        const units = Math.max(0, Math.round(input.units))
        if (!def || units <= 0) return
        const fallback = unitCostMicro(def.listPrice, units)
        const now = new Date().toISOString()
        const u = sql`${units}::numeric`
        await db.execute(sql`
            insert into vendor_usage (id, service, operation, units, currency, cost_micro, workspace_id, bot_id, job_id, ref, created_at)
            select ${crypto.randomUUID()}::text, ${input.service}::text, ${input.operation.slice(0, 40)}::text, ${units}::int,
                ${def.currency}::text,
                coalesce((
                    select ${unitCostSql(u)} from vendor_price p
                    where p.service = ${input.service}::text and p.effective_from <= ${now}::timestamp
                    order by p.effective_from desc limit 1
                ), ${fallback}::numeric)::bigint,
                ${input.workspaceId ?? null}::text, ${input.botId ?? null}::text, ${input.jobId ?? null}::text, ${input.ref ?? null}::text,
                ${now}::timestamp
            on conflict (ref) do nothing
        `)
    } catch (err) {
        console.error(`[vendor-usage] could not record ${input.service} ${input.operation}:`, err)
    }
}
