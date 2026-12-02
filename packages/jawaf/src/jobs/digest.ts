import { and, count, db, eq, gte, isNotNull, lte, ne } from "@repo/db"
import { jawafBot, jawafContact, jawafConversation, jawafMessage } from "@repo/db/schema"
import { jawafDailySummaryEmail } from "@repo/email"
import { audience, deliver, JAWAF_EMAIL_PATHS, nepalTime, notifyInternals } from "../notify"

/**
 * The daily summary email (plan/repo/polish/jawaf-complete-round.md task F). Run by boli-jobs' `digest` Workflow
 * (JOBS_RUNNER=workflow, 08:00 Nepal) and by main's daily cron `jawaf-digest` (JOBS_RUNNER=local): collect the last 24
 * hours per live bot, group by workspace, then `sendDigest` per workspace - ONE Resend batch with one mail per person
 * whose "Daily summary" switch is on for at least one of the bots, keyed `digest:<workspaceId>:<day>` so a retried step
 * or a second run that day never mails twice. A bot with nothing to tell is left out; a person with nothing gets none.
 */

export interface DigestBotLine {
    botId: string
    workspaceId: string
    name: string
    conversations: number
    /** Replies to visitors the bot could not answer. */
    notFound: number
    contacts: number
    followUpsDue: number
}

/** Per bot: visitor conversations, not-found replies and contacts since `since`, and contacts whose follow-up has come. */
export async function collectDigest(since: Date, now: Date): Promise<DigestBotLine[]> {
    const [convs, missed, contacts, due, bots] = await db.batch([
        db.select({ botId: jawafConversation.botId, n: count() }).from(jawafConversation)
            .where(and(gte(jawafConversation.startedAt, since), ne(jawafConversation.channel, "playground"))).groupBy(jawafConversation.botId),
        db.select({ botId: jawafMessage.botId, n: count() }).from(jawafMessage)
            .innerJoin(jawafConversation, eq(jawafConversation.id, jawafMessage.conversationId))
            .where(and(gte(jawafMessage.createdAt, since), eq(jawafMessage.role, "assistant"), eq(jawafMessage.status, "not_found"), ne(jawafConversation.channel, "playground")))
            .groupBy(jawafMessage.botId),
        db.select({ botId: jawafContact.botId, n: count() }).from(jawafContact).where(gte(jawafContact.createdAt, since)).groupBy(jawafContact.botId),
        db.select({ botId: jawafContact.botId, n: count() }).from(jawafContact)
            .where(and(isNotNull(jawafContact.followUpAt), lte(jawafContact.followUpAt, now), ne(jawafContact.status, "converted"), ne(jawafContact.status, "not_interested")))
            .groupBy(jawafContact.botId),
        db.select({ id: jawafBot.id, workspaceId: jawafBot.workspaceId, name: jawafBot.name }).from(jawafBot).where(and(eq(jawafBot.status, "live"), eq(jawafBot.demo, false))),
    ])
    const by = (rows: { botId: string; n: number }[]) => new Map(rows.map((r) => [r.botId, Number(r.n)]))
    const [c, m, k, f] = [by(convs), by(missed), by(contacts), by(due)]
    return bots
        .map((b) => ({ botId: b.id, workspaceId: b.workspaceId, name: b.name, conversations: c.get(b.id) ?? 0, notFound: m.get(b.id) ?? 0, contacts: k.get(b.id) ?? 0, followUpsDue: f.get(b.id) ?? 0 }))
        .filter((l) => l.conversations + l.contacts + l.followUpsDue > 0)
}

/** Group the lines by workspace: one send per workspace. */
export function digestByWorkspace(lines: DigestBotLine[]): Map<string, DigestBotLine[]> {
    const out = new Map<string, DigestBotLine[]>()
    for (const l of lines) out.set(l.workspaceId, [...(out.get(l.workspaceId) ?? []), l])
    return out
}

/**
 * Send one workspace's daily summary: each person gets the bots they switched it on for. `day` is the run's UTC date
 * (the key); `upTo` the moment the 24 hours ended (the words in the mail). True = mails went out. Never throws.
 */
export async function sendDigest(workspaceId: string, lines: DigestBotLine[], day: string, upTo: Date = new Date()): Promise<boolean> {
    try {
        const base = notifyInternals.appBase()
        if (!base || !lines.length) return false
        const r = await deliver({
            key: `digest:${workspaceId}:${day}`, kind: "digest", workspaceId, botId: null,
            mails: async () => {
                const people = await audience(workspaceId, lines.map((l) => l.botId))
                const perPerson = new Map<string, { email: string; bots: DigestBotLine[] }>()
                for (const l of lines) {
                    for (const p of people.get(l.botId) ?? []) {
                        if (!p.prefs.dailySummary) continue
                        const e = perPerson.get(p.userId) ?? { email: p.email, bots: [] }
                        e.bots.push(l)
                        perPerson.set(p.userId, e)
                    }
                }
                return [...perPerson.values()].map(({ email, bots }) => ({
                    to: email,
                    content: jawafDailySummaryEmail({
                        upTo: nepalTime(upTo),
                        bots: bots.map((b) => ({ name: b.name, conversations: b.conversations, notFound: b.notFound, contacts: b.contacts, followUpsDue: b.followUpsDue })),
                        // Jawaf home, switched to this workspace and the first bot listed (the switcher has the rest).
                        url: notifyInternals.openLink(base, { id: bots[0]!.botId, workspaceId }, JAWAF_EMAIL_PATHS.home),
                    }),
                }))
            },
        })
        return r === "sent"
    } catch (err) {
        console.error("[jawaf] digest failed", workspaceId, err instanceof Error ? err.message : err)
        return false
    }
}

/** The whole daily run in one call (main's local cron): collect the last 24 hours, then one send per workspace. */
export async function runDailyDigest(now: Date): Promise<{ workspaces: number; sent: number }> {
    const lines = await collectDigest(new Date(now.getTime() - 86_400_000), now)
    const day = now.toISOString().slice(0, 10)
    let sent = 0
    const byWorkspace = digestByWorkspace(lines)
    for (const [workspaceId, wsLines] of byWorkspace) if (await sendDigest(workspaceId, wsLines, day, now)) sent++
    return { workspaces: byWorkspace.size, sent }
}
