import "server-only"
import { cookies, headers } from "next/headers"
import { and, db, eq } from "@repo/db"
import { jawafBot, jawafCall } from "@repo/db/schema"
import { AppError } from "@repo/errors"
import { isSarvamAgentConfigured, sarvamAgentScope } from "@repo/sarvamai"
import { loadFactSheet } from "@repo/jawaf/voice"
import { JAWAF_BOOKING_MODES, JAWAF_LIMITS, type JawafBookingMode, type JawafCallSource, type JawafVoiceLanguage } from "@repo/boli/jawaf"
import { loadBot, type BotRow } from "@/lib/jawaf/bots"
import { isPublic, readVisitorId, VISITOR_COOKIE } from "@/lib/jawaf/public"
import { requireSession } from "@/lib/session"
import { requireWorkspaceAccess } from "@/lib/workspace"
import { isCallTokenConfigured, signCallToken } from "./call-token"
import type { JawafCallLanguageName, JawafCallSetup } from "./types"

/**
 * Call setup (plan/main/jawaf/jawaf-voice.md task 4): who may call which bot, and what the call carries. A practice
 * call needs a signed-in member of the bot's workspace with Jawaf access; a public / widget call needs a live (or
 * demo), unpaused bot with Voice on, and is tied to the visitor cookie. On success a `jawaf_call` row is written
 * (in_progress) and its id goes back with the agent ids (never the key), the input variables, the greeting and the
 * language. The runtime proxy (proxy.ts) then lets exactly that call start once.
 */

/** Who is calling: the signed-in person (practice) or the visitor cookie id (public, widget). */
export type JawafCaller = { kind: "member"; userId: string } | { kind: "visitor"; visitorId: string }

const oneOf = <T extends string>(list: readonly T[], v: string, fallback: T): T => (list as readonly string[]).includes(v) ? (v as T) : fallback

/** The SDK's language for the bot's voice: Nepali text is spoken by a Hindi Bulbul voice. */
export function languageNameFor(lang: string): JawafCallLanguageName {
    return (lang as JawafVoiceLanguage) === "en" ? "English" : "Hindi"
}

/** The bot's own greeting, else a general one in its voice language (agent.md's default, with the name). */
export function greetingFor(bot: Pick<BotRow, "name" | "voiceGreeting" | "voiceLanguage">): string {
    const own = bot.voiceGreeting?.trim()
    if (own) return own
    return languageNameFor(bot.voiceLanguage) === "English"
        ? `Hello, thank you for calling ${bot.name}. How can I help you?`
        : `नमस्ते! ${bot.name} मा फोन गर्नुभएकोमा धन्यवाद। भन्नुहोस्, म कसरी सहयोग गर्न सक्छु?`
}

/** Why this bot cannot take a call right now, as one sentence; null = it can. */
function notReadyReason(bot: BotRow, source: JawafCallSource): string | null {
    if (!bot.voiceEnabled) {
        return source === "practice" ? "Voice is off for this bot. Turn it on in Settings, then call again." : `${bot.name} does not take calls here yet.`
    }
    if (!isSarvamAgentConfigured() || !isCallTokenConfigured()) {
        // The names only, for the server log: never a value.
        console.warn("[jawaf voice] not set up: SARVAM_AGENTS_API_KEY / SARVAM_ORG_ID / SARVAM_WORKSPACE_ID / SARVAM_APP_ID / VOICE_TOOL_SECRET")
        return source === "practice" ? "Calls are not set up on this server yet: the voice agent's keys are missing." : `${bot.name} cannot take calls right now. Try the chat instead.`
    }
    return null
}

/** Practice: the signed-in member, the bot from their CURRENT workspace (loadBot filters by it). */
async function practiceCaller(botId: string): Promise<{ bot: BotRow; caller: JawafCaller }> {
    const session = await requireSession()
    const ws = await requireWorkspaceAccess("jawaf", "view")
    const bot = await loadBot(ws.id, botId)
    return { bot, caller: { kind: "member", userId: session.user.id } }
}

/**
 * Public / widget: the bot must be reachable publicly and not paused. The visitor is the `/j/<slug>` cookie; a first-
 * time visitor (never chatted) gets one here, with the same flags the chat would set.
 */
async function visitorCaller(botId: string, source: JawafCallSource): Promise<{ bot: BotRow; caller: JawafCaller }> {
    const [bot] = await db.select().from(jawafBot).where(eq(jawafBot.id, botId)).limit(1)
    if (!bot || !isPublic(bot)) throw new AppError("notfound", "This business could not be found.")
    if (bot.paused) throw new AppError("forbidden", `${bot.name} is paused right now.`)
    const jar = await cookies()
    const known = readVisitorId(jar.get(VISITOR_COOKIE)?.value)
    if (known) return { bot, caller: { kind: "visitor", visitorId: known } }
    const visitorId = crypto.randomUUID()
    const h = await headers()
    const secure = (h.get("x-forwarded-proto") ?? h.get("origin") ?? "").startsWith("https")
    const embedded = source === "widget" && secure
    jar.set(VISITOR_COOKIE, visitorId, {
        path: `/j/${bot.slug}`,
        maxAge: JAWAF_LIMITS.visitorMemoryDays * 24 * 60 * 60,
        httpOnly: true,
        secure: secure || undefined,
        sameSite: embedded ? "none" : "lax",
        ...(embedded ? { partitioned: true } : {}),
    })
    return { bot, caller: { kind: "visitor", visitorId } }
}

export async function callSetupFor(input: { botId: string; source: JawafCallSource }): Promise<JawafCallSetup> {
    const { bot, caller } = input.source === "practice" ? await practiceCaller(input.botId) : await visitorCaller(input.botId, input.source)
    const problem = notReadyReason(bot, input.source)
    if (problem) return { ready: false, businessName: bot.name, notReady: problem }

    const { orgId, workspaceId, appId } = sarvamAgentScope()
    const sheet = await loadFactSheet(bot.id)
    const callId = crypto.randomUUID()
    const callToken = await signCallToken({ botId: bot.id, workspaceId: bot.workspaceId, callId })
    await db.insert(jawafCall).values({
        id: callId,
        workspaceId: bot.workspaceId,
        botId: bot.id,
        source: input.source,
        status: "in_progress",
        userId: caller.kind === "member" ? caller.userId : null,
        visitorId: caller.kind === "visitor" ? caller.visitorId : null,
        factSheetBytes: sheet.bytes,
    })
    const bookingMode: JawafBookingMode = oneOf(JAWAF_BOOKING_MODES, bot.bookingMode, "hold")
    return {
        ready: true,
        callId,
        businessName: bot.name,
        source: input.source,
        agent: { orgId, workspaceId, appId, callerId: caller.kind === "member" ? `member-${caller.userId}` : `visitor-${caller.visitorId}` },
        variables: {
            business_name: bot.name,
            business_facts: sheet.text,
            bookings: bot.bookingsEnabled ? "yes" : "no",
            booking_mode: bookingMode,
            call_token: callToken,
        },
        greeting: greetingFor(bot),
        languageName: languageNameFor(bot.voiceLanguage),
    }
}

/** The call row a proxy request names, with the bot's tenant (proxy.ts). Null = no such call. */
export async function loadCallForStart(callId: string) {
    const [row] = await db
        .select({
            id: jawafCall.id, workspaceId: jawafCall.workspaceId, botId: jawafCall.botId, source: jawafCall.source, status: jawafCall.status,
            userId: jawafCall.userId, visitorId: jawafCall.visitorId, referenceId: jawafCall.referenceId, startedAt: jawafCall.startedAt,
            voiceEnabled: jawafBot.voiceEnabled,
        })
        .from(jawafCall)
        .innerJoin(jawafBot, and(eq(jawafBot.id, jawafCall.botId), eq(jawafBot.workspaceId, jawafCall.workspaceId)))
        .where(eq(jawafCall.id, callId))
        .limit(1)
    return row ?? null
}
