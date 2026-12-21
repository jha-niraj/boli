// @repo/billing - the sweep that stores `expired` on payments started but never finished (PAYMENT_EXPIRE_MINUTES).
// Hourly cron job; staging runs no crons, so screens also show an old open payment as expired (payment-status.ts).
// Only `pending` rows (the gateway page was opened); a `created` row never reached a gateway and is hidden everywhere.
// Never loses money: only rows with fulfilled_at IS NULL move, and a later paid answer from the gateway (return,
// "Check again", webhook, admin recheck) still applies the purchase - applyVerified/fulfil key on fulfilled_at.
import { db, sql } from '@repo/db'
import { defineCronJob } from '@repo/cron'
import { paymentExpiryCutoff } from './payment-status'

/** At most this many rows per run; the next hour takes the rest. */
const BATCH = 500

export async function expireStalePayments(now: Date = new Date()): Promise<{ expired: number }> {
    const cutoff = paymentExpiryCutoff(now).toISOString()
    const res = await db.execute(sql`
        UPDATE payment
           SET status = 'expired', updated_at = now()
         WHERE id IN (
               SELECT id FROM payment
                WHERE status = 'pending'
                  AND fulfilled_at IS NULL
                  AND created_at < ${cutoff}::timestamptz
                ORDER BY created_at
                LIMIT ${BATCH})
           AND status = 'pending'
           AND fulfilled_at IS NULL
        RETURNING id
    `)
    return { expired: res.rows.length }
}

export const expirePaymentsJob = defineCronJob({
    name: 'billing-expire-payments',
    slot: 'hourly',
    description: 'Marks payments started but not finished within 30 minutes as expired (a late paid answer still applies them).',
    run: ({ now }) => expireStalePayments(now),
})
