/**
 * The vendor services Boli PAYS for and meters (admin System > Costs; plan/repo/polish/jawaf-complete-round.md task G).
 * Plain module - no database - so the admin's client screens read the same list.
 *
 * A NEW SERVICE is one entry here plus one `recordVendorUsage({ service, operation, units, ... })` call after the
 * vendor call (./vendor-usage.ts). Its `listPrice` prices rows until an admin saves a price for it in System > Costs >
 * Prices (a vendor_price row); add a seed row to a SQL script when the list price is known.
 *
 * HOW A SERVICE IS PRICED (the same terms for every service, from vendor_price):
 *   monthly fee + included units + a price per block of extra units.
 * - A row's cost (vendor_usage.cost_micro, the chart, the per-bot table) uses the service's UNIT RATE: the plan's fee
 *   divided by its included units when the plan has both (Firecrawl Hobby: USD 19 / 5,000 = USD 0.0038 a credit), else
 *   the extra-unit price (Sarvam: pay as you go). Stable through the month, so a bot's share never moves after the fact.
 * - The month's BILL (the band) is the fee plus the units beyond the included ones at the extra price.
 */

export const VENDOR_CURRENCIES = ['USD', 'INR', 'NPR'] as const
export type VendorCurrency = (typeof VENDOR_CURRENCIES)[number]

/** Price terms, as stored on vendor_price. Money is millionths of the vendor currency. */
export interface VendorPriceTerms {
    planName: string
    monthlyFeeMicro: number
    includedUnits: number
    extraPriceMicro: number
    extraPerUnits: number
}

export interface VendorServiceDef {
    id: string
    /** What the admin reads: "Firecrawl", "Sarvam document reading". */
    label: string
    vendor: string
    /** One line: what Boli uses it for. */
    usedFor: string
    currency: VendorCurrency
    unit: { one: string; many: string }
    /** The list price used until a vendor_price row exists. */
    listPrice: VendorPriceTerms
    /** The vendor has a balance API this console reads (System > Costs "credits left"). */
    balanceApi?: 'firecrawl'
}

export const VENDOR_SERVICES = {
    firecrawl: {
        id: 'firecrawl',
        label: 'Firecrawl',
        vendor: 'Firecrawl',
        usedFor: 'Jawaf: mapping a website and reading its pages (first reads and re-reads)',
        currency: 'USD',
        unit: { one: 'credit', many: 'credits' },
        listPrice: { planName: 'Free', monthlyFeeMicro: 0, includedUnits: 1000, extraPriceMicro: 0, extraPerUnits: 1000 },
        balanceApi: 'firecrawl',
    },
    exa: {
        id: 'exa',
        label: 'Exa search',
        vendor: 'Exa',
        usedFor: 'Kura: searching the web for current facts',
        currency: 'USD',
        unit: { one: 'search', many: 'searches' },
        // List price as last known (about $5 per 1,000 searches); a vendor_price row overrides it - re-check on exa.ai.
        listPrice: { planName: 'Pay as you go', monthlyFeeMicro: 0, includedUnits: 0, extraPriceMicro: 5_000_000, extraPerUnits: 1000 },
    },
    sarvam_ocr: {
        id: 'sarvam_ocr',
        label: 'Sarvam document reading',
        vendor: 'Sarvam AI',
        usedFor: 'Jawaf: reading scanned PDFs and images (OCR)',
        currency: 'INR',
        unit: { one: 'page', many: 'pages' },
        listPrice: { planName: 'Pay as you go', monthlyFeeMicro: 0, includedUnits: 0, extraPriceMicro: 500_000, extraPerUnits: 1 },
    },
    sarvam_stt: {
        id: 'sarvam_stt',
        label: 'Sarvam speech to text',
        vendor: 'Sarvam AI',
        usedFor: 'Jawaf public chat: voice questions turned into text',
        currency: 'INR',
        unit: { one: 'second', many: 'seconds' },
        listPrice: { planName: 'Pay as you go', monthlyFeeMicro: 0, includedUnits: 0, extraPriceMicro: 29_400_000, extraPerUnits: 3600 },
    },
    sarvam_voice: {
        id: 'sarvam_voice',
        label: 'Sarvam voice calls',
        vendor: 'Sarvam AI',
        usedFor: 'Jawaf voice: calls answered by the shared Sarvam agent (billed per started minute)',
        currency: 'INR',
        unit: { one: 'minute', many: 'minutes' },
        // Rs 3.50 a minute, pay as you go, seen 2026-12-14 (@repo/boli/jawaf SARVAM_VOICE_RATE).
        listPrice: { planName: 'Pay as you go', monthlyFeeMicro: 0, includedUnits: 0, extraPriceMicro: 3_500_000, extraPerUnits: 1 },
    },
} as const satisfies Record<string, VendorServiceDef>

export type VendorServiceId = keyof typeof VENDOR_SERVICES
export const VENDOR_SERVICE_IDS = Object.keys(VENDOR_SERVICES) as VendorServiceId[]

export function isVendorServiceId(value: unknown): value is VendorServiceId {
    return typeof value === 'string' && Object.prototype.hasOwnProperty.call(VENDOR_SERVICES, value)
}

export function vendorService(id: VendorServiceId): VendorServiceDef {
    return VENDOR_SERVICES[id]
}

/** True when the unit rate is the plan's fee shared over its included units (see the header). */
function usesPlanRate(t: VendorPriceTerms): boolean {
    return t.includedUnits > 0 && t.monthlyFeeMicro > 0
}

/**
 * The cost of `units` at the service's unit rate, millionths of its currency (rounded). Mirrors the SQL in
 * ./vendor-usage.ts (UNIT_COST_SQL) - change both together.
 */
export function unitCostMicro(t: VendorPriceTerms, units: number): number {
    if (units <= 0) return 0
    if (usesPlanRate(t)) return Math.round((units * t.monthlyFeeMicro) / t.includedUnits)
    return Math.round((units * t.extraPriceMicro) / Math.max(1, t.extraPerUnits))
}

/** One month's bill for `units`: the fee plus the units beyond the included ones at the extra price. */
export function monthBillMicro(t: VendorPriceTerms, units: number): number {
    const extra = Math.max(0, units - t.includedUnits)
    return t.monthlyFeeMicro + Math.round((extra * t.extraPriceMicro) / Math.max(1, t.extraPerUnits))
}
