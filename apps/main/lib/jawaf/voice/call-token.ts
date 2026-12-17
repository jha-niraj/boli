import "server-only"
import { safeEqual } from "@repo/crypto/password"
import { AppError } from "@repo/errors"

/**
 * The signed call token (plan/main/jawaf/jawaf-voice.md). Every call carries one as the agent's `call_token` input
 * variable; the agent passes it to its tools (POST /api/jawaf/voice/tool/<name>, wave 3), which trust only what it
 * names. A visitor can read it (it travels in the browser's start message), but cannot change it or aim it at another
 * bot or call: it is HMAC-SHA256 (Web Crypto) over `botId.workspaceId.callId.expiry` with VOICE_TOOL_SECRET.
 *
 * Format: `<botId>.<workspaceId>.<callId>.<expiry seconds>.<hex signature>`. The ids are UUIDs (no dots).
 */

/** A call runs at most 10 minutes (the agent's limit); the token outlives it a little for the last tool call. */
export const CALL_TOKEN_TTL_SECONDS = 30 * 60

export interface CallTokenClaims {
    botId: string
    workspaceId: string
    callId: string
    /** Unix seconds. */
    expiresAt: number
}

/** Blank, whitespace-only and `__LIKE_THIS__` placeholders count as not set. */
function secret(): string {
    const value = process.env.VOICE_TOOL_SECRET?.trim()
    if (!value || value.startsWith("__")) throw new AppError("unknown", "VOICE_TOOL_SECRET is not set")
    return value
}

/** True when VOICE_TOOL_SECRET is set (calls cannot start without it). */
export function isCallTokenConfigured(): boolean {
    const value = process.env.VOICE_TOOL_SECRET?.trim()
    return Boolean(value && !value.startsWith("__"))
}

async function hmacHex(key: string, message: string): Promise<string> {
    const enc = new TextEncoder()
    const k = await crypto.subtle.importKey("raw", enc.encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"])
    const sig = new Uint8Array(await crypto.subtle.sign("HMAC", k, enc.encode(message)))
    return Array.from(sig, (b) => b.toString(16).padStart(2, "0")).join("")
}

const ID = /^[A-Za-z0-9_-]{1,100}$/

export async function signCallToken(claims: Omit<CallTokenClaims, "expiresAt"> & { expiresAt?: number }): Promise<string> {
    const expiresAt = claims.expiresAt ?? Math.floor(Date.now() / 1000) + CALL_TOKEN_TTL_SECONDS
    for (const id of [claims.botId, claims.workspaceId, claims.callId]) {
        if (!ID.test(id)) throw new AppError("unknown", "A call token id has a character it cannot carry.")
    }
    const payload = `${claims.botId}.${claims.workspaceId}.${claims.callId}.${expiresAt}`
    return `${payload}.${await hmacHex(secret(), payload)}`
}

/** The claims when the token is ours and not expired; null otherwise (never says which part failed). */
export async function verifyCallToken(token: string | null | undefined, now = Date.now()): Promise<CallTokenClaims | null> {
    if (!token || token.length > 600) return null
    const parts = token.trim().split(".")
    if (parts.length !== 5) return null
    const [botId, workspaceId, callId, expiry, sig] = parts as [string, string, string, string, string]
    if (![botId, workspaceId, callId].every((id) => ID.test(id)) || !/^\d{1,12}$/.test(expiry) || !/^[0-9a-f]{64}$/.test(sig)) return null
    const expected = await hmacHex(secret(), `${botId}.${workspaceId}.${callId}.${expiry}`)
    if (!safeEqual(sig, expected)) return null
    const expiresAt = Number(expiry)
    if (expiresAt * 1000 < now) return null
    return { botId, workspaceId, callId, expiresAt }
}
