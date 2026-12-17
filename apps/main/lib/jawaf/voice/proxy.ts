import "server-only"
import { and, db, eq, isNull } from "@repo/db"
import { jawafCall } from "@repo/db/schema"
import { AppError, isAppError } from "@repo/errors"
import { agentRuntimePath, isSarvamAgentConfigured, sarvamAgentScope, startAgentCall } from "@repo/sarvamai"
import { getSession } from "@/lib/session"
import { jawafIdSchema } from "@/schemas/jawaf"
import { loadCallForStart } from "./setup"

/**
 * The runtime proxy (plan/main/jawaf/jawaf-voice.md task 4), copied from Relay's lib/voice/runtime-proxy.ts. The one
 * request the Sarvam browser SDK makes before a call ("give me an address") comes here, so the agent key stays on the
 * server. The SDK builds `<baseUrl>orgs/<org>/workspaces/<ws>/apps/<app>/url?interaction_type=call`; the call component
 * sets baseUrl to `/api/jawaf/voice/runtime/<callId>/`, so the path that reaches the dispatcher is
 *
 *   GET /api/jawaf/voice/runtime/<callId>/orgs/<org>/workspaces/<ws>/apps/<app>/url?interaction_type=call
 *
 * (a query parameter cannot carry the call id: the SDK appends its path to baseUrl). Let through only when:
 * - the request is same-origin (sec-fetch-site), so another site cannot use up a person's calls;
 * - the path is exactly the configured agent, and interaction_type is `call` (nothing else goes upstream);
 * - the call row exists, is in_progress, has not started yet (no reference id), is fresh, and its bot still has Voice on;
 * - practice: the signed-in person is the one who set it up. Public / widget: the visitor cookie is scoped to
 *   /j/<slug> and never reaches /api, so the unguessable call id - issued to that visitor by the setup action, usable
 *   once and only for a few minutes - is the proof;
 * - the per-person start limiter allows it.
 * Only `{ url, reference_id }` goes back; the reference id is written on the call.
 */

/** A setup that is not used within this long is stale: start again. */
const START_WINDOW_MS = 3 * 60_000

/**
 * Starts per person (Relay's numbers). Counted in this Worker's memory: it stops a loop or an impatient finger, but each
 * running copy of the Worker counts for itself. A hard limit needs a shared store (boli-jobs' RateLimiter).
 */
const LIMITS = [{ windowMs: 60_000, max: 6 }, { windowMs: 3_600_000, max: 40 }]
const starts = new Map<string, number[]>()

function countStart(who: string): void {
    const now = Date.now()
    const longest = Math.max(...LIMITS.map((l) => l.windowMs))
    for (const [id, times] of starts) if (now - (times.at(-1) ?? 0) > longest) starts.delete(id)
    const mine = (starts.get(who) ?? []).filter((t) => now - t < longest)
    if (LIMITS.some((l) => mine.filter((t) => now - t < l.windowMs).length >= l.max)) {
        throw new AppError("ratelimit", "Too many calls in a short time. Wait a little, then call again.")
    }
    starts.set(who, [...mine, now])
}

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store" } })
/** The call component reads `code: "not_set_up"` and shows the sentence as a designed state, not a fault. */
const notSetUp = (error: string) => json({ success: false, error, kind: "unknown", code: "not_set_up" }, 503)

/** `rest` = the path after `voice/runtime/`: `<callId>`, then the SDK's seven parts. */
export async function handleJawafRuntimeProxy(rest: string[], request: Request): Promise<Response> {
    const site = request.headers.get("sec-fetch-site")
    if (site && site !== "same-origin") throw new AppError("forbidden")

    const [rawCallId, ...path] = rest
    const callId = jawafIdSchema.safeParse(rawCallId)
    if (!callId.success) throw new AppError("notfound")
    if (!isSarvamAgentConfigured()) return notSetUp("Calls are not set up on this server yet: the voice agent's keys are missing.")
    const scope = sarvamAgentScope()
    const allowed = agentRuntimePath(scope)
    if (path.length !== allowed.length || path.some((part, i) => part !== allowed[i])) throw new AppError("notfound")
    if (new URL(request.url).searchParams.get("interaction_type") !== "call") throw new AppError("validation", "Only voice calls can be started here.")

    const call = await loadCallForStart(callId.data)
    if (!call) throw new AppError("notfound")
    if (call.source === "practice") {
        const s = await getSession()
        if (!s) throw new AppError("auth", "Your session ended. Sign in again.")
        if (!call.userId || call.userId !== s.user.id) throw new AppError("notfound")
    } else if (!call.visitorId) {
        throw new AppError("notfound")
    }
    if (call.status !== "in_progress" || call.referenceId || Date.now() - call.startedAt.getTime() > START_WINDOW_MS) {
        throw new AppError("validation", "This call has already started or ended. Call again.")
    }
    if (!call.voiceEnabled) return notSetUp("Voice was turned off for this bot. Turn it on in Settings, then call again.")

    countStart(call.userId ? `u:${call.userId}` : `v:${call.visitorId}`)

    let address: Awaited<ReturnType<typeof startAgentCall>>
    try {
        address = await startAgentCall(scope)
    } catch (err) {
        // The sentence only: startAgentCall keeps the status in `cause`, never the body.
        console.error("[jawaf voice] Sarvam did not start a call:", isAppError(err) ? err.kind : "unknown error")
        if (isAppError(err) && err.retryable === false) return notSetUp(err.userMessage)
        if (isAppError(err) && err.kind === "quota") return notSetUp(err.userMessage)
        throw err
    }
    // Only an unstarted call takes the reference (a second request for the same call id gets nothing new).
    const updated = await db.update(jawafCall)
        .set({ referenceId: address.referenceId, updatedAt: new Date() })
        .where(and(eq(jawafCall.id, call.id), eq(jawafCall.workspaceId, call.workspaceId), isNull(jawafCall.referenceId)))
        .returning({ id: jawafCall.id })
    if (!updated.length) throw new AppError("validation", "This call has already started. Call again.")
    return json({ url: address.url, reference_id: address.referenceId })
}
