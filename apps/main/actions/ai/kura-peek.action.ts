'use server'

// Kura's right-column reads (plan/main/kura/kura-tools.md task 6): a quick look at a row a tool listed, and the free
// times a move-booking card offers. Every export is a public endpoint: each checks the session, then the CURRENT
// workspace's Kura and Jawaf access itself; the record is found by its id INSIDE that workspace (lib/jawaf/kura-reads.ts),
// never trusted from the browser alone. Reads only - a move itself is a card press through the chat route.
import { ok, fail, failWith, type ActionResult } from '@repo/errors'
import { canUseProduct } from '@repo/boli/workspace-access'
import { getSession } from '@/lib/session'
import { getCurrentWorkspaceFor } from '@/lib/workspace'
import { kuraPeek, kuraRecordBot } from '@/lib/jawaf/kura-reads'
import { bookingFreeTimes } from '@/lib/ai/actions-bookings'
import type { KuraPeekData } from '@/lib/ai/types'
import { kuraFreeTimesSchema, kuraPeekSchema, type KuraFreeTimesInput, type KuraPeekInput } from '@/schemas/kura-peek'

const NO_ACCESS = 'You do not have access to Jawaf in this workspace.'

export async function getKuraPeek(input: KuraPeekInput): Promise<ActionResult<KuraPeekData>> {
    try {
        const s = await getSession()
        if (!s) return failWith('auth', 'Your session ended. Sign in again.')
        const parsed = kuraPeekSchema.safeParse(input)
        if (!parsed.success) return failWith('validation', 'That could not be opened.')
        const ws = await getCurrentWorkspaceFor(s.user.id)
        if (!canUseProduct(ws, 'kura') || !canUseProduct(ws, 'jawaf', 'view')) return failWith('forbidden', NO_ACCESS)
        return ok(await kuraPeek(ws.id, parsed.data.kind, parsed.data.id))
    } catch (err) {
        return fail(err, 'kura.peek')
    }
}

/** Free starts (ISO instants) for a booking's service on one Nepal day, the booking's own time left free. */
export async function getKuraFreeTimes(input: KuraFreeTimesInput): Promise<ActionResult<string[]>> {
    try {
        const s = await getSession()
        if (!s) return failWith('auth', 'Your session ended. Sign in again.')
        const parsed = kuraFreeTimesSchema.safeParse(input)
        if (!parsed.success) return failWith('validation', parsed.error.issues[0]?.message ?? 'Pick a day.')
        const ws = await getCurrentWorkspaceFor(s.user.id)
        if (!canUseProduct(ws, 'kura') || !canUseProduct(ws, 'jawaf', 'answer')) return failWith('forbidden', NO_ACCESS)
        const botId = await kuraRecordBot(ws.id, 'booking', parsed.data.bookingId)
        if (!botId) return failWith('notfound', 'That booking could not be found. It may have been deleted.')
        const r = await bookingFreeTimes({ workspaceId: ws.id, botId, bookingId: parsed.data.bookingId, day: parsed.data.day })
        return r.ok ? ok(r.times) : failWith('conflict', r.message)
    } catch (err) {
        return fail(err, 'kura.freeTimes')
    }
}
