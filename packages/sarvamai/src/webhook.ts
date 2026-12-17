// @repo/sarvamai - checking that a webhook really came from Sarvam. Behaviour copied from Relay
// (moonshots/relay apps/main/lib/voice/webhook.ts, 2026-12-15), moved to Web Crypto so it runs on Workers as is.
//
// Signing (docs.sarvam.ai, read 2026-12-15): HMAC-SHA256 of `<Sarvam-Timestamp>.<raw body>`, keyed with the WHOLE
// secret including its `whsec_` start, sent in the `Sarvam-Signature` header. The payload page writes it as
// `sha256=<hex>`, the settings page names only the hash; the prefixed and the bare hex are accepted, nothing else. Only
// a webhook SAVED in Sarvam is signed - a URL typed into a deployment is not, and is refused.
import { safeEqual } from '@repo/crypto/password'

export const SARVAM_SIGNATURE_HEADER = 'sarvam-signature'
export const SARVAM_TIMESTAMP_HEADER = 'sarvam-timestamp'
/** Older or newer than this and the delivery is refused, so a captured one cannot be replayed later. */
export const WEBHOOK_MAX_AGE_SECONDS = 5 * 60

export interface VerifyWebhookInput {
    /** SARVAM_WEBHOOK_SECRET, whole (with `whsec_`). */
    secret: string
    /** The raw body exactly as received (read it with `request.text()` before parsing). */
    body: string
    signature: string | null
    timestamp: string | null
    /** Milliseconds; for tests. */
    now?: number
}

const encoder = new TextEncoder()

function toHex(buf: ArrayBuffer): string {
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}

/** HMAC-SHA256 hex of `<timestamp>.<body>`. Exported for tests and for signing a test delivery. */
export async function signWebhook(secret: string, timestamp: string, body: string): Promise<string> {
    const key = await crypto.subtle.importKey('raw', encoder.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
    return toHex(await crypto.subtle.sign('HMAC', key, encoder.encode(`${timestamp}.${body}`)))
}

/** True only for a fresh delivery signed with this secret. Never throws on bad input; it is just false. */
export async function verifyWebhookSignature(input: VerifyWebhookInput): Promise<boolean> {
    const { secret, body, signature, timestamp } = input
    if (!secret || !signature || !timestamp || !/^\d{1,12}$/.test(timestamp)) return false
    const now = input.now ?? Date.now()
    // Both ways: a time far ahead would otherwise stay open to replay until it passes.
    if (Math.abs(now / 1000 - Number(timestamp)) > WEBHOOK_MAX_AGE_SECONDS) return false
    const given = /^(?:sha256=)?([0-9a-fA-F]{64})$/.exec(signature.trim())?.[1]?.toLowerCase()
    if (!given) return false
    return safeEqual(await signWebhook(secret, timestamp, body), given)
}

/** Reads the two headers off a request. The body must still be read once, raw, by the caller. */
export function webhookHeaders(headers: Headers): { signature: string | null; timestamp: string | null } {
    return { signature: headers.get(SARVAM_SIGNATURE_HEADER), timestamp: headers.get(SARVAM_TIMESTAMP_HEADER) }
}
