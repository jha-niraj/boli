import 'server-only'
import { z } from 'zod'
import { modelMessageSchema, type ModelMessage } from '@repo/ai'
import { db, and, eq, asc, desc, isNull, count } from '@repo/db'
import { aiConversations, aiMessages, apiKey } from '@repo/db/schema'
import { BOLI_CHAT, MICRO_PER_CREDIT, formatCredits } from '@repo/boli'
import { ROUTES } from '@/lib/navigation'
import { getBalanceMicro } from '@/lib/platform/credits'
import { asParts } from './parts'
import { publicCard, type KuraPart } from './protocol'
import { asKuraSettings } from './settings'
import { KEEP_EXCHANGES } from './summary'
import { KURA_DISLIKE_REASONS, type ChatViewMessage, type ConversationRow, type ConversationView, type KuraDislikeReason, type NeedsYouItem, type NeedsYouList } from './types'

/**
 * Server reads for Kura. Every read filters by the signed-in person's id AND the current workspace (a chat belongs to
 * the workspace it was started in and charges it; each person's chats stay their own) - a conversation id from the URL
 * is never trusted on its own. Called from the route's server half and from actions/ai (which check the session).
 */

export async function listConversationsFor(userId: string, workspaceId: string): Promise<ConversationRow[]> {
    const rows = await db
        .select({ id: aiConversations.id, title: aiConversations.title, updatedAt: aiConversations.updatedAt })
        .from(aiConversations)
        .where(and(eq(aiConversations.userId, userId), eq(aiConversations.workspaceId, workspaceId)))
        .orderBy(desc(aiConversations.updatedAt))
        .limit(100)
    return rows.map((r) => ({ id: r.id, title: r.title, updatedAt: r.updatedAt.toISOString() }))
}

export type MessageRow = typeof aiMessages.$inferSelect

export async function conversationRows(userId: string, workspaceId: string, conversationId: string): Promise<{ title: string; settings: unknown; botId: string | null; summary: unknown; rows: MessageRow[] } | null> {
    const [conv, rows] = await db.batch([
        db.select({ title: aiConversations.title, settings: aiConversations.settings, botId: aiConversations.botId, summary: aiConversations.summary }).from(aiConversations)
            .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, userId), eq(aiConversations.workspaceId, workspaceId))).limit(1),
        db.select().from(aiMessages)
            .where(and(eq(aiMessages.conversationId, conversationId), eq(aiMessages.userId, userId)))
            .orderBy(asc(aiMessages.createdAt)),
    ])
    const c = conv[0]
    return c ? { title: c.title, settings: c.settings, botId: c.botId, summary: c.summary, rows } : null
}

export function toView(rows: MessageRow[]): ChatViewMessage[] {
    return rows.map((r) => r.role === 'user'
        ? { id: r.id, role: 'user', text: r.display ?? r.content, parts: [] }
        : {
            id: r.id, role: 'assistant', text: '', parts: viewParts(asParts(r.parts)),
            rating: r.rating === 1 || r.rating === -1 ? r.rating : null,
            ratingReason: isDislikeReason(r.ratingReason) ? r.ratingReason : null,
        })
}

/** A card's stored action stays on the server: the browser gets the card without it. */
export function viewParts(parts: KuraPart[]): KuraPart[] {
    return parts.map((p) => (p.type === 'card' ? { ...p, card: publicCard(p.card) } : p))
}

function isDislikeReason(v: string | null): v is KuraDislikeReason {
    return KURA_DISLIKE_REASONS.some((x) => x.key === v)
}

export async function loadConversationView(userId: string, workspaceId: string, conversationId: string): Promise<ConversationView | null> {
    const found = await conversationRows(userId, workspaceId, conversationId)
    return found
        ? { id: conversationId, title: found.title, messages: toView(found.rows), settings: asKuraSettings(found.settings), botId: found.botId }
        : null
}

/** A new chat's title: the first message, one line, cut at 60 characters. No model call. */
export function titleFrom(text: string): string {
    const one = text.replace(/\s+/g, ' ').trim()
    return one.length > 60 ? `${one.slice(0, 57).trimEnd()}...` : one || 'New chat'
}

/** A rough token count (about 3 characters per token for English and Romanized Nepali on Gemma's tokenizer). */
export const estimateTokens = (text: string) => Math.ceil(text.length / 3)

const storedMessages = z.array(modelMessageSchema)

/**
 * The model history, rebuilt from stored rows: each user message with its own context block after it (a late system
 * message, replayed unchanged), each assistant turn replayed from the provider-shaped messages stored with it (tool calls
 * and results included, byte for byte), or its text for an older row. Thinking is never replayed.
 *
 * Only the LAST `KEEP_EXCHANGES` exchanges go word for word (task 17); older turns reach the model only as lines of the
 * running summary (lib/ai/summary.ts), which the route puts in this turn's late context. `keptFrom` is the first kept
 * user message's time, so the summary block lists only what happened before it.
 *
 * Safety net: the kept rows still have to fit the model's context window. Whole rows drop from the oldest end, so the
 * frozen start (`fixedTokens`: the instructions and the tools), the history, this turn's message, context and summary
 * (`turnTokens`) and the reply budget fit.
 */
export function buildHistory(rows: MessageRow[], budget: { fixedTokens: number; turnTokens: number; maxTokens: number }): { messages: ModelMessage[]; keptFrom: Date | null } {
    // The window: from the KEEP_EXCHANGES-th last user message on.
    const userAt = rows.flatMap((r, i) => (r.role === 'user' ? [i] : []))
    const windowStart = userAt.length > KEEP_EXCHANGES ? userAt[userAt.length - KEEP_EXCHANGES]! : 0
    const units: { messages: ModelMessage[]; tokens: number; at: Date | null }[] = []
    for (const r of rows.slice(windowStart)) {
        let messages: ModelMessage[]
        if (r.role === 'user') {
            messages = [{ role: 'user', content: r.content }]
            if (r.context) messages.push({ role: 'system', content: r.context })
        } else {
            const parsed = storedMessages.safeParse(r.modelMessages)
            if (parsed.success && parsed.data.length) messages = parsed.data
            else if (r.content.trim()) messages = [{ role: 'assistant', content: r.content }]
            else continue
        }
        units.push({ messages, tokens: estimateTokens(JSON.stringify(messages)) + 4 * messages.length, at: r.role === 'user' ? r.createdAt : null })
    }
    let room = BOLI_CHAT.contextTokens - budget.maxTokens - budget.fixedTokens - budget.turnTokens - 64
    const kept: ModelMessage[] = []
    let keptFrom: Date | null = null
    for (let i = units.length - 1; i >= 0 && room > 0; i--) {
        const u = units[i]!
        if (u.tokens > room) break
        room -= u.tokens
        kept.unshift(...u.messages)
        if (u.at) keptFrom = u.at
    }
    // Start on a user turn. A context block must be followed by the reply (a failed turn stored none): drop it otherwise,
    // then never put two user turns side by side.
    while (kept[0] && kept[0].role !== 'user') kept.shift()
    const noOrphans = kept.filter((m, i) => m.role !== 'system' || (kept[i + 1] !== undefined && kept[i + 1]!.role !== 'user'))
    const messages = noOrphans.filter((m, i) => !(m.role === 'user' && noOrphans[i + 1]?.role === 'user'))
    return { messages, keptFrom: messages.length ? keptFrom : null }
}

// ─── Needs you (cheap reads, no model call) ───────────────────────────────────

/** Below this many credits the list says they are running low. */
const LOW_BALANCE_MICRO = 10 * MICRO_PER_CREDIT

/**
 * What a Boli person should act on. Each source has its own try/catch, so one failure marks the list partial instead
 * of hiding it.
 */
export async function needsYouFor(viewer: { id: string; emailVerified: boolean }, workspaceId: string): Promise<NeedsYouList> {
    const items: NeedsYouItem[] = []
    const failed: string[] = []

    if (!viewer.emailVerified) {
        items.push({
            id: 'verify-email',
            group: 'now',
            title: 'Verify your email',
            detail: 'Open the link we sent you - your free credits arrive when it is verified.',
            href: ROUTES.profile,
            action: 'Open profile',
        })
    }

    const [balance, keys] = await Promise.allSettled([
        getBalanceMicro(workspaceId),
        db.select({ n: count() }).from(apiKey).where(and(eq(apiKey.workspaceId, workspaceId), isNull(apiKey.revokedAt))),
    ])

    if (balance.status === 'fulfilled') {
        const micro = balance.value
        if (micro <= 0) {
            items.push({ id: 'credits-out', group: 'now', title: 'You are out of credits', detail: 'Kura and the API stop until you add credits.', href: `${ROUTES.billing}?tab=plans`, action: 'Add credits' })
        } else if (micro < LOW_BALANCE_MICRO) {
            items.push({ id: 'credits-low', group: 'today', title: 'Credits running low', detail: `${formatCredits(micro)} credits left.`, href: `${ROUTES.billing}?tab=plans`, action: 'Add credits' })
        }
    } else {
        console.error('[kura] needs-you: balance failed', balance.reason instanceof Error ? balance.reason.message : balance.reason)
        failed.push('your credit balance')
    }

    if (keys.status === 'fulfilled') {
        if ((keys.value[0]?.n ?? 0) === 0) {
            items.push({ id: 'first-key', group: 'later', title: 'Create your first API key', detail: 'Call boli-chat from your own code with the same model.', href: ROUTES.keys, action: 'API keys' })
        }
    } else {
        console.error('[kura] needs-you: api keys failed', keys.reason instanceof Error ? keys.reason.message : keys.reason)
        failed.push('your API keys')
    }

    return { items, failed }
}
