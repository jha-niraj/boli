import 'server-only'
import { db, and, asc, eq } from '@repo/db'
import { jawafBot } from '@repo/db/schema'
import { canUseProduct } from '@repo/boli/workspace-access'
import type { CurrentWorkspace } from '@/lib/workspace'
import type { KuraBotOption } from './types'

/**
 * The Jawaf bots a Kura chat can be about (the composer's bot chip). Every read filters by the CURRENT workspace and is
 * gated with Jawaf access: a member without it gets none, and a bot id from the browser is only used if it is one of
 * these. A workspace has at most 10 bots, so one query.
 */
export async function kuraBotsFor(ws: CurrentWorkspace): Promise<KuraBotOption[]> {
    if (!canUseProduct(ws, 'jawaf')) return []
    const rows = await db
        .select({ id: jawafBot.id, name: jawafBot.name, status: jawafBot.status })
        .from(jawafBot)
        .where(eq(jawafBot.workspaceId, ws.id))
        .orderBy(asc(jawafBot.createdAt))
    return rows.map((r) => ({ id: r.id, name: r.name, status: r.status === 'live' ? 'live' : 'draft' }))
}

/** One bot of this workspace the person can use, or null (another workspace's id, a deleted bot, no Jawaf access). */
export async function kuraBotFor(ws: CurrentWorkspace, botId: string): Promise<KuraBotOption | null> {
    if (!canUseProduct(ws, 'jawaf')) return null
    const [row] = await db
        .select({ id: jawafBot.id, name: jawafBot.name, status: jawafBot.status })
        .from(jawafBot)
        .where(and(eq(jawafBot.id, botId), eq(jawafBot.workspaceId, ws.id)))
        .limit(1)
    return row ? { id: row.id, name: row.name, status: row.status === 'live' ? 'live' : 'draft' } : null
}
