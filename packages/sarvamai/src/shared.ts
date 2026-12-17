// @repo/sarvamai - shared plumbing: base URL, key lookup, HTTP error mapping, base64. Not a public entry.
import { AppError } from '@repo/errors'

export const SARVAM_BASE = 'https://api.sarvam.ai'

/** Every call accepts an explicit key (a Worker `env` binding); otherwise SARVAM_API_KEY is read at call time. */
export interface SarvamAuth {
    apiKey?: string
}

/** True when SARVAM_API_KEY is set (whitespace-only counts as missing). Server-only. */
export function isSarvamConfigured(): boolean {
    return Boolean(process.env.SARVAM_API_KEY?.trim())
}

export function sarvamKey(auth?: SarvamAuth): string {
    const key = auth?.apiKey?.trim() || process.env.SARVAM_API_KEY?.trim()
    if (!key) throw new AppError('unknown', 'SARVAM_API_KEY is not set')
    return key
}

/**
 * Map a failed Sarvam response to an AppError. The user message never carries the body (it can echo the input text);
 * the body goes to `cause` for the server log only.
 */
export async function sarvamHttpError(res: Response, what: string): Promise<AppError> {
    const detail = (await res.text().catch(() => '')).slice(0, 300)
    const cause = new Error(`Sarvam ${what} HTTP ${res.status}: ${detail}`)
    if (res.status === 429) return new AppError('ratelimit', `The ${what} service is busy - try again in a moment.`, { cause })
    if (res.status === 402 || res.status === 403) return new AppError('quota', `The ${what} service is out of credit.`, { cause })
    if (res.status === 400 || res.status === 413 || res.status === 422) {
        return new AppError('validation', `The ${what} service could not use that input.`, { cause })
    }
    if (res.status === 401) return new AppError('unknown', `The ${what} service rejected the API key.`, { cause })
    return new AppError('network', `The ${what} service failed - try again.`, { cause })
}

/** fetch with a timeout; a thrown network error becomes a retryable AppError. */
export async function sarvamFetch(url: string, init: RequestInit, what: string, timeoutMs: number): Promise<Response> {
    try {
        return await fetch(url, { ...init, signal: init.signal ?? AbortSignal.timeout(timeoutMs) })
    } catch (err) {
        throw new AppError('network', `The ${what} service could not be reached.`, { cause: err })
    }
}

export function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms))
}

/** Standard base64 -> bytes (`atob` exists in Workers, browsers and Node 16+). */
export function base64ToBytes(base64: string): Uint8Array {
    const bin = atob(base64)
    const out = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
    return out
}

/** Bytes -> standard base64, chunked so a large clip does not blow the argument limit. */
export function bytesToBase64(bytes: Uint8Array): string {
    let bin = ''
    const CHUNK = 0x8000
    for (let i = 0; i < bytes.length; i += CHUNK) bin += String.fromCharCode(...bytes.subarray(i, i + CHUNK))
    return btoa(bin)
}

// ---------------------------------------------------------------------------------------------------------------------
// Voice agents (apps.sarvam.ai): one shared agent, addressed by org / workspace / app, with its own key.
// ---------------------------------------------------------------------------------------------------------------------

/** Sarvam's voice agent platform (app runtime, analytics). Not the speech API host. */
export const SARVAM_APPS_BASE = 'https://apps.sarvam.ai/api'

/** The env names of the shared voice agent. The key is a voice agents key, separate from SARVAM_API_KEY. */
export const SARVAM_AGENT_ENV = ['SARVAM_AGENTS_API_KEY', 'SARVAM_ORG_ID', 'SARVAM_WORKSPACE_ID', 'SARVAM_APP_ID'] as const

/** Which Sarvam agent a call or a report belongs to. `appId` is the agent id ("Copy agent ID" in Sarvam). */
export interface SarvamAgentScope {
    orgId: string
    workspaceId: string
    appId: string
    apiKey: string
}

/** Blank, whitespace-only and `__LIKE_THIS__` placeholders all count as not set. */
function agentEnv(key: string): string | null {
    const value = process.env[key]?.trim()
    return value && !value.startsWith('__') ? value : null
}

/** True when every voice agent variable is set. Server-only. */
export function isSarvamAgentConfigured(): boolean {
    return SARVAM_AGENT_ENV.every((k) => agentEnv(k) !== null)
}

/**
 * The shared agent from env (SARVAM_AGENTS_API_KEY, SARVAM_ORG_ID, SARVAM_WORKSPACE_ID, SARVAM_APP_ID). Throws naming
 * the missing variables - never their values.
 */
export function sarvamAgentScope(): SarvamAgentScope {
    const [apiKey, orgId, workspaceId, appId] = SARVAM_AGENT_ENV.map(agentEnv)
    if (!apiKey || !orgId || !workspaceId || !appId) {
        const missing = SARVAM_AGENT_ENV.filter((k) => agentEnv(k) === null).join(', ')
        throw new AppError('unknown', `${missing} ${missing.includes(',') ? 'are' : 'is'} not set`)
    }
    return { apiKey, orgId, workspaceId, appId }
}

/** `org/workspace/app`, each part URL-encoded. */
export function agentPath(scope: SarvamAgentScope): string {
    return [scope.orgId, scope.workspaceId, scope.appId].map(encodeURIComponent).join('/')
}
