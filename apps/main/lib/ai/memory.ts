import 'server-only'
import { db, and, asc, desc, eq, ilike, isNotNull, isNull, sql } from '@repo/db'
import { kuraMemory, KURA_MEMORY_MAX_CHARS, type KuraMemoryKind, type KuraMemoryScope } from '@repo/db/schema'
import { AppError } from '@repo/errors'
import { canUseProduct } from '@repo/boli/workspace-access'
import { embedConfigured, embedOne, vectorLiteral } from '@/lib/jawaf/embed'
import type { CurrentWorkspace } from '@/lib/workspace'
import type { KuraMemoryData } from '@/types/kura-memory'

/**
 * Kura memory (plan/main/kura/kura-tools.md task 19), learnt from gurukulhq's Saathi (`lib/ai/memory/memory.ts`).
 *
 * Two scopes in `kura_memory`:
 *   - 'user'      a person's preferences ("reply to me in Romanized"). Theirs alone: never shown to anyone else, never
 *                 searched across people. Used in all their chats in that workspace.
 *   - 'workspace' the business's shared rules and facts ("we are closed on Saturdays"). Every member with Kura reads them;
 *                 the owner and members who manage Jawaf add, edit, pin and forget them (`canCurateWorkspaceMemory`).
 *
 * Sent by size: the person's preferences and the workspace's PINNED memories go into every turn's LATE context
 * (`loadPromptMemory` + `memoryBlock`, never the frozen system prompt - AGENTS.md section 12); everything else is
 * recalled by meaning (`recallMemory`, the `recall_memory` tool). Records always win over a memory.
 *
 * The model never writes here: saving and forgetting happen only from a pressed card (lib/ai/actions.ts `memory.*`) or
 * Settings > Kura memory (actions/kura-memory.action.ts). Every function takes an explicit viewer and filters by its
 * workspace id (and user id for user scope); none reads the session, so the route, the tools and the actions share one
 * implementation.
 */

export interface MemoryViewer {
    userId: string
    workspace: CurrentWorkspace
}

export interface KuraMemoryRow {
    id: string
    scope: KuraMemoryScope
    kind: KuraMemoryKind
    text: string
    pinned: boolean
    createdAt: Date
    updatedAt: Date
}

/** Owner and members who manage Jawaf: the people who may change the workspace's shared memory. */
export function canCurateWorkspaceMemory(ws: CurrentWorkspace): boolean {
    return ws.role === 'owner' || canUseProduct(ws, 'jawaf', 'manage')
}

/** Kura memory belongs to Kura: anyone with Kura in the workspace reads their own and the workspace's. */
export function canUseMemory(ws: CurrentWorkspace): boolean {
    return canUseProduct(ws, 'kura')
}

const NO_KURA = (ws: CurrentWorkspace) => new AppError('forbidden', `You do not have Kura in ${ws.name}. Ask its owner, or switch workspace.`)
const NOT_CURATOR = (ws: CurrentWorkspace) =>
    new AppError('forbidden', `Only the owner of ${ws.name}, or someone who manages Jawaf there, can change what Kura remembers for the whole workspace.`)

/** One line, trimmed, at most KURA_MEMORY_MAX_CHARS. */
export function cleanMemoryText(text: string): string {
    return text.replace(/\s+/g, ' ').trim().slice(0, KURA_MEMORY_MAX_CHARS)
}

const normalised = (text: string) => text.toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim()

const COLS = {
    id: kuraMemory.id,
    scope: kuraMemory.scope,
    kind: kuraMemory.kind,
    text: kuraMemory.text,
    pinned: kuraMemory.pinned,
    createdAt: kuraMemory.createdAt,
    updatedAt: kuraMemory.updatedAt,
}

/** The rows this viewer may READ: their own preferences and the workspace's shared memories, active only. */
function readable(viewer: MemoryViewer) {
    return and(
        eq(kuraMemory.workspaceId, viewer.workspace.id),
        eq(kuraMemory.status, 'active'),
        sql`(${kuraMemory.scope} = 'workspace' OR (${kuraMemory.scope} = 'user' AND ${kuraMemory.userId} = ${viewer.userId}))`,
    )
}

// ─── Every turn: the late context block ───────────────────────────────────────

/** Caps on what rides on every turn. ~600 tokens at most (3.3 characters a token on Gemma). */
export const PROMPT_MEMORY = { preferences: 12, pinned: 12, chars: 2000 } as const

export interface PromptMemory {
    preferences: string[]
    pinned: string[]
}

/**
 * The person's active preferences and the workspace's pinned memories, newest first, within the character budget.
 * Never throws: a memory failure must not take the chat down; it degrades to none.
 */
export async function loadPromptMemory(viewer: MemoryViewer): Promise<PromptMemory> {
    if (!canUseMemory(viewer.workspace)) return { preferences: [], pinned: [] }
    try {
        const ws = eq(kuraMemory.workspaceId, viewer.workspace.id)
        const active = eq(kuraMemory.status, 'active')
        const [prefs, pinned] = await db.batch([
            db.select({ text: kuraMemory.text }).from(kuraMemory)
                .where(and(ws, active, eq(kuraMemory.scope, 'user'), eq(kuraMemory.userId, viewer.userId)))
                .orderBy(desc(kuraMemory.updatedAt)).limit(PROMPT_MEMORY.preferences),
            db.select({ text: kuraMemory.text }).from(kuraMemory)
                .where(and(ws, active, eq(kuraMemory.scope, 'workspace'), eq(kuraMemory.pinned, true)))
                .orderBy(desc(kuraMemory.updatedAt)).limit(PROMPT_MEMORY.pinned),
        ])
        let budget: number = PROMPT_MEMORY.chars
        const take = (rows: { text: string }[]) => rows.map((r) => r.text).filter((t) => {
            if (t.length + 4 > budget) return false
            budget -= t.length + 4
            return true
        })
        // Preferences first: they change how Kura answers THIS person, so they win the budget.
        return { preferences: take(prefs), pinned: take(pinned) }
    } catch (err) {
        console.error('[kura memory] load failed', err instanceof Error ? err.message : err)
        return { preferences: [], pinned: [] }
    }
}

/** The block for the late context, or undefined when there is nothing to remember (no tokens spent). */
export function memoryBlock(mem: PromptMemory): string | undefined {
    if (!mem.preferences.length && !mem.pinned.length) return undefined
    return [
        'What this person and workspace asked Kura to remember. Records and tool results win over these.',
        ...(mem.preferences.length ? ['This person:', ...mem.preferences.map((p) => `- ${p}`)] : []),
        ...(mem.pinned.length ? ['The workspace:', ...mem.pinned.map((p) => `- ${p}`)] : []),
    ].join('\n')
}

// ─── Recall by meaning ────────────────────────────────────────────────────────

export interface RecalledMemory extends KuraMemoryRow {
    /** Cosine similarity 0..1, or null from the text fallback. */
    similarity: number | null
}

/** Below this a neighbour is noise, not a memory (BGE-M3 cosine). */
const MIN_SIMILARITY = 0.35

/** Fill missing embeddings for a few of this viewer's readable rows - the lazy half of "never block the save". */
async function backfill(viewer: MemoryViewer): Promise<void> {
    if (!embedConfigured()) return
    const missing = await db.select({ id: kuraMemory.id, text: kuraMemory.text }).from(kuraMemory)
        .where(and(readable(viewer), isNull(kuraMemory.embedding)))
        .orderBy(desc(kuraMemory.updatedAt)).limit(8)
    // Sequential and idempotent: an interrupted backfill resumes on the next recall.
    for (const row of missing) await embedRow(viewer.workspace.id, row.id, row.text)
}

/**
 * Active memories this viewer may read (their own preferences and the workspace's), nearest in meaning first, top `k`.
 * Falls back to a plain text match when embeddings are not available, so recall degrades instead of disappearing.
 */
export async function recallMemory(viewer: MemoryViewer, query: string, k = 5): Promise<RecalledMemory[]> {
    if (!canUseMemory(viewer.workspace)) throw NO_KURA(viewer.workspace)
    const q = query.trim().slice(0, 300)
    const limit = Math.max(1, Math.min(10, Math.trunc(k)))
    let vec: number[] | null = null
    if (q && embedConfigured()) {
        await backfill(viewer).catch(() => undefined)
        vec = await embedOne(q).catch(() => null)
    }
    if (vec) {
        const lit = vectorLiteral(vec)
        const rows = await db.select({ ...COLS, similarity: sql<number>`1 - (${kuraMemory.embedding} <=> ${lit}::vector)` }).from(kuraMemory)
            .where(and(readable(viewer), isNotNull(kuraMemory.embedding)))
            .orderBy(sql`${kuraMemory.embedding} <=> ${lit}::vector`)
            .limit(limit)
        return rows.map((r) => ({ ...r, similarity: Number(r.similarity) })).filter((r) => r.similarity >= MIN_SIMILARITY)
    }
    const words = q ? q.replace(/[%_]/g, ' ') : ''
    const rows = await db.select(COLS).from(kuraMemory)
        .where(and(readable(viewer), words ? ilike(kuraMemory.text, `%${words}%`) : undefined))
        .orderBy(desc(kuraMemory.pinned), desc(kuraMemory.updatedAt))
        .limit(limit)
    return rows.map((r) => ({ ...r, similarity: null }))
}

// ─── Lists, save, edit, forget (shared by the card actions and Settings) ──────

export interface MemoryLists {
    mine: KuraMemoryRow[]
    workspace: KuraMemoryRow[]
    canCurate: boolean
}

/** Settings > Kura memory: the person's own and the workspace's active memories (pinned first, then newest). */
export async function listMemories(viewer: MemoryViewer): Promise<MemoryLists> {
    if (!canUseMemory(viewer.workspace)) throw NO_KURA(viewer.workspace)
    const ws = eq(kuraMemory.workspaceId, viewer.workspace.id)
    const active = eq(kuraMemory.status, 'active')
    const [mine, shared] = await db.batch([
        db.select(COLS).from(kuraMemory)
            .where(and(ws, active, eq(kuraMemory.scope, 'user'), eq(kuraMemory.userId, viewer.userId)))
            .orderBy(desc(kuraMemory.updatedAt)).limit(200),
        db.select(COLS).from(kuraMemory)
            .where(and(ws, active, eq(kuraMemory.scope, 'workspace')))
            .orderBy(desc(kuraMemory.pinned), desc(kuraMemory.updatedAt), asc(kuraMemory.id)).limit(200),
    ])
    return { mine, workspace: shared, canCurate: canCurateWorkspaceMemory(viewer.workspace) }
}

/** One active memory this viewer may read, or null. */
export async function getMemory(viewer: MemoryViewer, id: string): Promise<KuraMemoryRow | null> {
    const [row] = await db.select(COLS).from(kuraMemory).where(and(readable(viewer), eq(kuraMemory.id, id))).limit(1)
    return row ?? null
}

/** Throws unless this viewer may change `scope` memories now. */
export function assertCanWrite(viewer: MemoryViewer, scope: KuraMemoryScope): void {
    if (!canUseMemory(viewer.workspace)) throw NO_KURA(viewer.workspace)
    if (scope === 'workspace' && !canCurateWorkspaceMemory(viewer.workspace)) throw NOT_CURATOR(viewer.workspace)
}

/** Best effort: a failed embedding leaves null for `backfill` (recall still finds it by text). */
async function embedRow(workspaceId: string, id: string, text: string): Promise<void> {
    if (!embedConfigured()) return
    try {
        const v = await embedOne(text)
        await db.update(kuraMemory).set({ embedding: v }).where(and(eq(kuraMemory.id, id), eq(kuraMemory.workspaceId, workspaceId)))
    } catch (err) {
        console.error('[kura memory] embed failed', err instanceof Error ? err.message : err)
    }
}

export interface MemoryInput {
    scope: KuraMemoryScope
    text: string
    kind?: KuraMemoryKind
    /** Workspace scope only. */
    pinned?: boolean
}

/**
 * Save a memory (re-checks access). The same words already remembered in that scope are not saved twice: the existing
 * row is returned (and touched, so it moves to the top). The embedding is computed after the row is saved.
 */
export async function saveMemory(viewer: MemoryViewer, input: MemoryInput): Promise<{ row: KuraMemoryRow; existed: boolean }> {
    assertCanWrite(viewer, input.scope)
    const text = cleanMemoryText(input.text)
    if (text.length < 3) throw new AppError('validation', 'Write a few words for Kura to remember.')
    const kind: KuraMemoryKind = input.kind ?? (input.scope === 'user' ? 'preference' : 'fact')
    const ws = viewer.workspace.id
    const owner = input.scope === 'user' ? eq(kuraMemory.userId, viewer.userId) : isNull(kuraMemory.userId)

    const same = await db.select(COLS).from(kuraMemory)
        .where(and(eq(kuraMemory.workspaceId, ws), eq(kuraMemory.scope, input.scope), owner, eq(kuraMemory.status, 'active')))
        .orderBy(desc(kuraMemory.updatedAt)).limit(200)
    const dup = same.find((r) => normalised(r.text) === normalised(text))
    if (dup) {
        const pinned = input.scope === 'workspace' && input.pinned ? true : dup.pinned
        const [row] = await db.update(kuraMemory).set({ pinned, updatedAt: new Date() })
            .where(and(eq(kuraMemory.id, dup.id), eq(kuraMemory.workspaceId, ws))).returning(COLS)
        return { row: row ?? dup, existed: true }
    }

    const [row] = await db.insert(kuraMemory).values({
        workspaceId: ws,
        scope: input.scope,
        userId: input.scope === 'user' ? viewer.userId : null,
        kind,
        text,
        pinned: input.scope === 'workspace' ? input.pinned ?? false : false,
        createdBy: viewer.userId,
    }).returning(COLS)
    if (!row) throw new AppError('unknown', 'Kura could not save that. Try again.')
    await embedRow(ws, row.id, text)
    return { row, existed: false }
}

/** The row this viewer may CHANGE, or a thrown AppError (not found, or not theirs to change). */
async function writable(viewer: MemoryViewer, id: string): Promise<KuraMemoryRow> {
    const row = await getMemory(viewer, id)
    if (!row) throw new AppError('notfound', 'That memory is gone. Refresh the list.')
    assertCanWrite(viewer, row.scope)
    return row
}

export interface MemoryPatch {
    text?: string
    kind?: KuraMemoryKind
    pinned?: boolean
}

export async function editMemory(viewer: MemoryViewer, id: string, patch: MemoryPatch): Promise<KuraMemoryRow> {
    const current = await writable(viewer, id)
    const text = patch.text !== undefined ? cleanMemoryText(patch.text) : current.text
    if (text.length < 3) throw new AppError('validation', 'Write a few words for Kura to remember.')
    const changedText = text !== current.text
    const [row] = await db.update(kuraMemory).set({
        text,
        kind: patch.kind ?? current.kind,
        pinned: current.scope === 'workspace' ? patch.pinned ?? current.pinned : false,
        ...(changedText ? { embedding: null } : {}),
        updatedAt: new Date(),
    }).where(and(eq(kuraMemory.id, id), eq(kuraMemory.workspaceId, viewer.workspace.id))).returning(COLS)
    if (!row) throw new AppError('notfound', 'That memory is gone. Refresh the list.')
    if (changedText) await embedRow(viewer.workspace.id, id, text)
    return row
}

/** Forget = status 'forgotten' (no longer sent, recalled or listed). */
export async function forgetMemory(viewer: MemoryViewer, id: string): Promise<KuraMemoryRow> {
    const row = await writable(viewer, id)
    await db.update(kuraMemory).set({ status: 'forgotten', updatedAt: new Date() })
        .where(and(eq(kuraMemory.id, id), eq(kuraMemory.workspaceId, viewer.workspace.id)))
    return row
}

export const scopeWord = (scope: KuraMemoryScope) => (scope === 'user' ? 'Just you' : 'The whole workspace')

/** Settings > Kura memory's data, dates as ISO (the page and its refetch share it). */
export async function kuraMemoryData(viewer: MemoryViewer): Promise<KuraMemoryData> {
    const base = { workspaceName: viewer.workspace.name, canCurate: canCurateWorkspaceMemory(viewer.workspace) }
    if (!canUseMemory(viewer.workspace)) return { ...base, mine: [], workspace: [], hasKura: false }
    const lists = await listMemories(viewer)
    const item = (r: KuraMemoryRow) => ({ id: r.id, scope: r.scope, kind: r.kind, text: r.text, pinned: r.pinned, updatedAt: r.updatedAt.toISOString() })
    return { ...base, mine: lists.mine.map(item), workspace: lists.workspace.map(item), hasKura: true }
}
