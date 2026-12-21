import 'server-only'
import { boliConfigured, boliUpstream } from './boli'

/**
 * Is boli-chat answering right now? One cheap read of the upstream (`GET <origin>/v1/models` with the key, the same
 * endpoint docs/deploy.md section 4 checks by hand), timed, with a short timeout. The result is kept in this Worker
 * isolate's memory for CACHE_MS, so a page render, the Kura chip and the /models badge share one read and nothing calls
 * the model per render. `fresh: true` (admin "Check again") skips the cache and refreshes it.
 *
 * A read only: it never writes anywhere (AGENTS.md section 6). Nothing in flight is shared between requests (a Worker
 * must not await another request's I/O); two requests in the same instant may both read, which is fine.
 *
 * The classification follows Kura's (apps/main/lib/ai/errors.ts `classifyModelError`): no answer at all (the tunnel or
 * llama-server is off - Cloudflare answers 530 / error 1033), a timeout, or any 5xx is the model resting; 401/403 is
 * the key being refused (the model is just as unavailable to people, the admin sees why).
 */

export type BoliModelState = 'live' | 'unavailable' | 'not_configured'

export interface BoliModelStatus {
    state: BoliModelState
    /** Time to answer the check, in ms (null when it never answered). */
    ms: number | null
    /** For the admin: why it is not live ("HTTP 530 - the tunnel has no connector", "no answer in 2.5 s", ...). */
    detail: string | null
    checkedAt: string
}

const CACHE_MS = 45_000
const TIMEOUT_MS = 2_500

let cached: { at: number; value: BoliModelStatus } | null = null

function why(status: number): string {
    if (status === 530) return 'HTTP 530 - the tunnel has no connector (the model machine or cloudflared is off)'
    if (status === 502 || status === 504) return `HTTP ${status} - the tunnel could not reach llama-server`
    if (status === 503) return 'HTTP 503 - llama-server is loading the model'
    if (status === 401 || status === 403) return `HTTP ${status} - the model server refused this app's key (LLAMA_API_KEY)`
    return `HTTP ${status}`
}

async function check(): Promise<BoliModelStatus> {
    const checkedAt = new Date().toISOString()
    if (!boliConfigured()) return { state: 'not_configured', ms: null, detail: 'LLAMA_BASE_URL or BOLI_UPSTREAM_MODEL is not set', checkedAt }
    const up = boliUpstream()
    const started = performance.now()
    try {
        const res = await fetch(`${up.origin}/v1/models`, {
            headers: up.apiKey ? { authorization: `Bearer ${up.apiKey}` } : {},
            signal: AbortSignal.timeout(TIMEOUT_MS),
            cache: 'no-store',
        })
        const ms = Math.round(performance.now() - started)
        // Drain the body so the connection is released (the list itself is not needed).
        await res.arrayBuffer().catch(() => null)
        if (res.ok) return { state: 'live', ms, detail: null, checkedAt }
        return { state: 'unavailable', ms, detail: why(res.status), checkedAt }
    } catch (err) {
        const timedOut = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError')
        return { state: 'unavailable', ms: null, detail: timedOut ? `no answer in ${TIMEOUT_MS / 1000} s` : 'could not connect', checkedAt }
    }
}

/** boli-chat's status, cached per Worker isolate for about 45 seconds. Never throws. */
export async function boliModelStatus(opts: { fresh?: boolean } = {}): Promise<BoliModelStatus> {
    const now = Date.now()
    if (!opts.fresh && cached && now - cached.at < CACHE_MS) return cached.value
    const value = await check()
    cached = { at: Date.now(), value }
    return value
}
