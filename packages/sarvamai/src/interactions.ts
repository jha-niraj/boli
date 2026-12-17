// @repo/sarvamai - what Sarvam keeps of a finished voice agent call: its details, the fields the agent filled in, the
// transcript with its English translation, and the recording. Copied from Relay (moonshots/relay, 2026-12-15) and
// given the recording.
//
// Docs (read 2026-12-17):
// - https://docs.sarvam.ai/voice-agents/api/analytics/interactions.md - GET .../{org}/{workspace}/{app}/interactions.
//   Answers are cached for 60 seconds per URL, so `end_datetime` is the present moment: asking again a second later is
//   a new question.
// - https://docs.sarvam.ai/voice-agents/api/analytics/recordings.md - GET .../{org}/{workspace}/{app}/recordings/{id}
//   returns the WAV itself (audio/wav), 404 when the call has no recording. The id looks like `<YYYYMMDD>/<id>`; the
//   slash may be sent as %2F.
//
// A browser call has no deployment, so no webhook: these are how its record is filled in. Never log what comes back
// (the caller's number and words are personal data).
import { AppError } from '@repo/errors'
import { agentPath, SARVAM_APPS_BASE, sarvamFetch, sarvamHttpError, type SarvamAgentScope } from './shared'

const BASE = `${SARVAM_APPS_BASE}/analytics/v1`
const WHAT = 'voice agent calls'

/** A WAV is about 2 MB a minute at 16 kHz; 60 MB is a half-hour call with room to spare. */
export const RECORDING_MAX_BYTES = 60 * 1024 * 1024

export interface SarvamTurn {
    role: 'agent' | 'user'
    text: string
}

/** Every field may be missing; times are UTC without an offset. */
export interface SarvamInteraction {
    interaction_id: string
    start_datetime?: string | null
    end_datetime?: string | null
    duration_in_seconds?: number | null
    /** The caller's number, unmasked: personal data. */
    user_contact?: string | null
    language_name?: string | null
    num_messages?: number | null
    ended_by?: string | null
    failure_reason?: string | null
    is_debug_call?: boolean | null
    /** A link to the recording on Sarvam's side; use `getRecording` to download it from code. */
    audio_url?: string | null
    agent_variables?: Record<string, unknown> | null
    original_transcript?: SarvamTurn[] | null
    /** Entry i is the English of entry i above. */
    translate_transcript?: SarvamTurn[] | null
}

/** The calls with these ids that Sarvam has finished writing down. One that is not there yet is simply left out. */
export async function getInteractions(
    scope: SarvamAgentScope,
    ids: string[],
    since: Date,
    timeoutMs = 6000,
): Promise<SarvamInteraction[]> {
    if (!ids.length) return []
    const query = new URLSearchParams({
        start_datetime: since.toISOString(),
        end_datetime: new Date().toISOString(),
        limit: String(Math.min(1000, ids.length)),
        include_transcript: 'true',
        // Conditions on the same field are ORed.
        filter_conditions: JSON.stringify(ids.map((value) => ({ field: 'interaction_id', operator: 'equals', value }))),
    })
    const res = await sarvamFetch(
        `${BASE}/${agentPath(scope)}/interactions?${query}`,
        { headers: { 'X-API-Key': scope.apiKey }, cache: 'no-store' },
        WHAT,
        timeoutMs,
    )
    if (!res.ok) throw await sarvamHttpError(res, WHAT)
    const body: unknown = await res.json()
    const items = body && typeof body === 'object' && 'items' in body ? body.items : null
    if (!Array.isArray(items)) throw new AppError('unknown', 'Sarvam sent its calls in a shape we do not know.')
    return items.filter(
        (i): i is SarvamInteraction => !!i && typeof i === 'object' && 'interaction_id' in i && ids.includes(String(i.interaction_id)),
    )
}

/** One call, or null when Sarvam has not written it down yet. */
export async function getInteraction(
    scope: SarvamAgentScope,
    id: string,
    since: Date,
    timeoutMs = 6000,
): Promise<SarvamInteraction | null> {
    const [found] = await getInteractions(scope, [id], since, timeoutMs)
    return found ?? null
}

export interface SarvamRecording {
    bytes: Uint8Array
    /** `audio/wav` per the docs; whatever Sarvam says is kept. */
    contentType: string
}

/** The call's recording, or null when it has none (404). Throws AppError on any other failure or a recording too big. */
export async function getRecording(scope: SarvamAgentScope, interactionId: string, timeoutMs = 30_000): Promise<SarvamRecording | null> {
    const what = 'call recording'
    const res = await sarvamFetch(
        `${BASE}/${agentPath(scope)}/recordings/${encodeURIComponent(interactionId)}`,
        { headers: { 'X-API-Key': scope.apiKey }, cache: 'no-store' },
        what,
        timeoutMs,
    )
    if (res.status === 404) {
        await res.body?.cancel()
        return null
    }
    if (!res.ok) throw await sarvamHttpError(res, what)
    if (Number(res.headers.get('content-length') ?? 0) > RECORDING_MAX_BYTES) {
        await res.body?.cancel()
        throw new AppError('validation', 'The call recording is too large to keep.')
    }
    const bytes = new Uint8Array(await res.arrayBuffer())
    if (bytes.byteLength > RECORDING_MAX_BYTES) throw new AppError('validation', 'The call recording is too large to keep.')
    if (!bytes.byteLength) return null
    const contentType = res.headers.get('content-type')?.split(';')[0]?.trim() || 'audio/wav'
    return { bytes, contentType }
}
