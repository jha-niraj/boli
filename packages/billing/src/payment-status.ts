// @repo/billing/payment-status - when an unfinished payment counts as expired. Pure (no database): screens and filters
// use it so a payment older than the window reads "Expired" even before the hourly sweep (payment-expiry.ts) marks it.
// Reads never write: a page shows the honest status, only the cron job stores it.
import type { PaymentStatus } from '@repo/db/schema'

/** Owner decision (2026-12-21): a payment started but not finished within 30 minutes closes itself. */
export const PAYMENT_EXPIRE_MINUTES = 30
export const PAYMENT_EXPIRE_MS = PAYMENT_EXPIRE_MINUTES * 60 * 1000

/** Still waiting on the buyer or the gateway. */
export function isOpenPaymentStatus(status: PaymentStatus): boolean {
    return status === 'created' || status === 'pending'
}

/** The instant before which an open payment counts as expired. */
export function paymentExpiryCutoff(now: Date = new Date()): Date {
    return new Date(now.getTime() - PAYMENT_EXPIRE_MS)
}

/**
 * The status a screen shows: an open payment older than the window is `expired` (whether or not the sweep has stored
 * it yet). A fulfilled payment is never expired - fulfil sets `succeeded` in the same write.
 */
export function displayPaymentStatus(status: PaymentStatus, createdAt: Date, fulfilledAt: Date | null, now: Date = new Date()): PaymentStatus {
    if (fulfilledAt) return status
    if (isOpenPaymentStatus(status) && createdAt.getTime() < now.getTime() - PAYMENT_EXPIRE_MS) return 'expired'
    return status
}
