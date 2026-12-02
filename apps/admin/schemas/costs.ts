import { z } from "zod"
import { VENDOR_SERVICE_IDS } from "@repo/billing/vendor-services"

/** A money or rate figure typed by an admin: digits with up to 6 decimals ("19", "0.50", "142.35"). */
const decimal = z.string().trim().regex(/^\d{1,9}(\.\d{1,6})?$/, "Use a number like 19 or 0.50")
/** A YYYY-MM-DD day (a Nepal day). */
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Pick a date")

export const vendorPriceSchema = z.object({
    service: z.enum(VENDOR_SERVICE_IDS as [string, ...string[]]),
    planName: z.string().trim().min(1, "Name the plan").max(60),
    monthlyFee: decimal,
    includedUnits: z.number().int().min(0).max(1_000_000_000),
    extraPrice: decimal,
    extraPerUnits: z.number().int().min(1).max(1_000_000_000),
    effectiveFrom: day,
    note: z.string().trim().max(200).optional(),
})
export type VendorPriceInput = z.infer<typeof vendorPriceSchema>

export const fxRateSchema = z.object({
    pair: z.enum(["USD_NPR", "USD_INR", "INR_NPR"]),
    rate: decimal,
    effectiveFrom: day,
    note: z.string().trim().max(200).optional(),
})
export type FxRateInput = z.infer<typeof fxRateSchema>
