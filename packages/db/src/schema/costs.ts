// costs tables - what Boli PAYS its vendors (admin System > Costs). Exported from index.ts.
//
// vendor_usage: one row per metered vendor call (a Firecrawl scrape or map, a Sarvam OCR job, a Sarvam speech clip),
//   written right after the call by @repo/billing/vendor-usage. `units` is in the service's own unit (credits, pages,
//   seconds - packages/billing/src/vendor-services.ts); `cost_micro` is millionths of the VENDOR's currency (USD for
//   Firecrawl, INR for Sarvam), priced at write time from the vendor_price row in force then (re-priced when an admin
//   saves a price whose window covers the row). `ref` is an idempotency key for calls that can be retried (a Sarvam job
//   id); null for calls that cost again when repeated.
// vendor_price: the price list, edited in admin with history - a new row per change, `effective_from` decides which
//   row prices a moment, so an old month keeps the price it was billed at.
// fx_rate: exchange rates with history, base -> quote (USD -> NPR, USD -> INR, INR -> NPR), `rate_e6` = quote units per
//   one base unit times 1,000,000.
import { bigint, index, integer, pgTable, text, timestamp, uniqueIndex } from 'drizzle-orm/pg-core'
import { workspace } from './workspace'
import { jawafBot } from './jawaf'

export const vendorUsage = pgTable(
    'vendor_usage',
    {
        id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
        /** A VendorServiceId (`firecrawl`, `sarvam_ocr`, `sarvam_stt`). */
        service: text('service').notNull(),
        /** What was done: `scrape`, `map`, `ocr`, `stt`. */
        operation: text('operation').notNull(),
        units: integer('units').notNull(),
        /** The vendor's currency (`USD`, `INR`). */
        currency: text('currency').notNull(),
        /** Millionths of `currency`. */
        costMicro: bigint('cost_micro', { mode: 'number' }).notNull().default(0),
        workspaceId: text('workspace_id').references(() => workspace.id, { onDelete: 'set null' }),
        botId: text('bot_id').references(() => jawafBot.id, { onDelete: 'set null' }),
        /** The jawaf_job that made the call, when one did. */
        jobId: text('job_id'),
        /** Idempotency key for a call that may be retried (unique when set). */
        ref: text('ref'),
        createdAt: timestamp('created_at').notNull().defaultNow(),
    },
    (t) => [
        uniqueIndex('vendor_usage_ref_uq').on(t.ref),
        index('vendor_usage_created_idx').on(t.createdAt),
        index('vendor_usage_service_created_idx').on(t.service, t.createdAt),
        index('vendor_usage_bot_created_idx').on(t.botId, t.createdAt),
    ],
)

export const vendorPrice = pgTable(
    'vendor_price',
    {
        id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
        service: text('service').notNull(),
        /** "Hobby", "Pay as you go". */
        planName: text('plan_name').notNull(),
        currency: text('currency').notNull(),
        /** The plan's fixed monthly fee, millionths of `currency` (0 = pay as you go). */
        monthlyFeeMicro: bigint('monthly_fee_micro', { mode: 'number' }).notNull().default(0),
        /** Units the monthly fee includes (0 = none). */
        includedUnits: integer('included_units').notNull().default(0),
        /** The price of `extra_per_units` units beyond the included ones, millionths of `currency`. */
        extraPriceMicro: bigint('extra_price_micro', { mode: 'number' }).notNull().default(0),
        /** How many units `extra_price_micro` buys (1000 credits for $5; 3600 seconds for Rs 29.40). */
        extraPerUnits: integer('extra_per_units').notNull().default(1),
        effectiveFrom: timestamp('effective_from').notNull(),
        note: text('note'),
        createdById: text('created_by_id'),
        createdAt: timestamp('created_at').notNull().defaultNow(),
    },
    (t) => [uniqueIndex('vendor_price_service_from_uq').on(t.service, t.effectiveFrom)],
)

export const fxRate = pgTable(
    'fx_rate',
    {
        id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
        /** `USD` or `INR`. */
        base: text('base').notNull(),
        /** `NPR` or `INR`. */
        quote: text('quote').notNull(),
        /** Quote units for one base unit, times 1,000,000 (USD -> NPR 142.00 = 142000000). */
        rateE6: bigint('rate_e6', { mode: 'number' }).notNull(),
        effectiveFrom: timestamp('effective_from').notNull(),
        note: text('note'),
        createdById: text('created_by_id'),
        createdAt: timestamp('created_at').notNull().defaultNow(),
    },
    (t) => [uniqueIndex('fx_rate_pair_from_uq').on(t.base, t.quote, t.effectiveFrom)],
)
