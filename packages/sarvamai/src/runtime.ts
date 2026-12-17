// @repo/sarvamai - the one request the Sarvam browser SDK makes before a call: "give me an address to connect to".
// The app's proxy route calls this so the agent key stays on the server, and hands the browser only `url` and
// `referenceId`. Copied from Relay's runtime proxy (moonshots/relay apps/main/lib/voice/runtime-proxy.ts, 2026-12-15),
// without its session check and per-person limiter: those belong to the app's route.
import { z } from 'zod'
import { AppError } from '@repo/errors'
import { agentPath, SARVAM_APPS_BASE, type SarvamAgentScope } from './shared'

const RUNTIME = `${SARVAM_APPS_BASE}/app-runtime`
const TIMEOUT_MS = 10_000

const replySchema = z.object({
    url: z.string().regex(/^wss:\/\/\S+$/).max(8000),
    reference_id: z.string().min(1).max(500),
})

export interface AgentCallAddress {
    /** The wss address the browser SDK connects to. Short-lived; never stored. */
    url: string
    referenceId: string
}

/**
 * The path the browser SDK asks for, as the parts after `app-runtime/`. A proxy lets exactly this through for the
 * shared agent and nothing else.
 */
export function agentRuntimePath(scope: Pick<SarvamAgentScope, 'orgId' | 'workspaceId' | 'appId'>): string[] {
    return ['orgs', scope.orgId, 'workspaces', scope.workspaceId, 'apps', scope.appId, 'url']
}

/**
 * Ask Sarvam for a call address for the agent. Only `interaction_type=call` goes upstream; anything else the browser
 * sent (an agent version, say) is the proxy's to drop. Throws an AppError whose message is safe to show; the status
 * goes to `cause` (never the body, which can repeat what was sent).
 */
export async function startAgentCall(scope: SarvamAgentScope, opts: { timeoutMs?: number } = {}): Promise<AgentCallAddress> {
    const path = agentRuntimePath(scope).map(encodeURIComponent).join('/')
    let res: Response
    try {
        res = await fetch(`${RUNTIME}/${path}?interaction_type=call`, {
            headers: { 'X-API-Key': scope.apiKey },
            cache: 'no-store',
            redirect: 'manual',
            signal: AbortSignal.timeout(opts.timeoutMs ?? TIMEOUT_MS),
        })
    } catch (err) {
        throw new AppError('network', 'The voice line did not answer. Try again in a moment.', { cause: err })
    }
    if (!res.ok) {
        await res.body?.cancel()
        const cause = new Error(`Sarvam app-runtime HTTP ${res.status}`)
        if (res.status === 401 || res.status === 403) {
            throw new AppError('unknown', 'The voice line cannot pick up: Sarvam did not accept the voice agent key.', { cause, retryable: false })
        }
        if (res.status === 402) throw new AppError('quota', 'The voice line cannot pick up: the Sarvam account is out of credit.', { cause })
        if (res.status === 404) {
            throw new AppError('unknown', 'The voice line cannot pick up: the voice agent has no published version.', { cause, retryable: false })
        }
        if (res.status === 429) throw new AppError('ratelimit', 'The voice line is busy. Wait a minute, then call again.', { cause })
        throw new AppError('network', 'The voice line is not working right now. Try again in a moment.', { cause })
    }
    const body = replySchema.safeParse(await res.json().catch(() => null))
    if (!body.success) {
        throw new AppError('network', 'The voice line is not working right now. Try again in a moment.', {
            cause: new Error('Sarvam app-runtime sent no usable address'),
        })
    }
    return { url: body.data.url, referenceId: body.data.reference_id }
}
