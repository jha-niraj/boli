import "server-only"
import { and, count, db, eq, ne } from "@repo/db"
import { jawafFactSection, jawafPage, notification, workspaceMember } from "@repo/db/schema"
import { ROUTES } from "@/lib/navigation"
import type { JawafGoLiveCheck, JawafShareState } from "@/types/jawaf-share"
import type { BotRow } from "./bots"
import { widgetSites } from "./widget-sites"

/**
 * Going live (plan/repo/polish/jawaf-complete-round.md task A). The checks are read here once and used by the Share
 * page, the go-live action and `updateJawafBot` (setup's "Go live"), so no path can make a bot live without them.
 */

/** One round trip: sources read + the About section's state. */
export async function goLiveCheck(botId: string): Promise<JawafGoLiveCheck> {
    const [read, about] = await db.batch([
        db.select({ n: count() }).from(jawafPage).where(and(eq(jawafPage.botId, botId), eq(jawafPage.readStatus, "read"), eq(jawafPage.status, "included"))),
        db.select({ approved: jawafFactSection.approved }).from(jawafFactSection).where(and(eq(jawafFactSection.botId, botId), eq(jawafFactSection.key, "about"))),
    ])
    const sourcesRead = Number(read[0]?.n ?? 0)
    const aboutApproved = about.some((a) => a.approved)
    const aboutDrafted = !aboutApproved && about.length > 0
    return { sourcesRead, aboutApproved, aboutDrafted, ready: sourcesRead > 0 && aboutApproved }
}

/** The plain sentence for what is still missing (the action's error). */
export function missingSentence(c: JawafGoLiveCheck): string {
    const missing = [
        c.sourcesRead > 0 ? null : "read at least one website page or file (Knowledge > Pages or Files)",
        c.aboutApproved ? null : "approve the About section of your facts (Knowledge > Facts)",
    ].filter((s): s is string => !!s)
    return `Before your bot goes live, ${missing.join(" and ")}.`
}

export async function shareState(bot: BotRow): Promise<JawafShareState> {
    return {
        botId: bot.id,
        name: bot.name,
        slug: bot.slug,
        status: bot.status === "live" ? "live" : "draft",
        paused: bot.paused,
        check: await goLiveCheck(bot.id),
        widgetSites: widgetSites(bot),
    }
}

/**
 * Tell the workspace's other members the bot went live or offline (best effort, run from `after()`): one insert for
 * everyone. In-app only, no topic (there is no Jawaf topic yet), so nobody's preferences are read in a loop.
 */
export async function notifyLiveChange(input: { workspaceId: string; actorId: string; botName: string; live: boolean }): Promise<void> {
    const members = await db.select({ userId: workspaceMember.userId }).from(workspaceMember)
        .where(and(eq(workspaceMember.workspaceId, input.workspaceId), ne(workspaceMember.userId, input.actorId)))
    if (!members.length) return
    await db.insert(notification).values(members.map((m) => ({
        userId: m.userId,
        title: input.live ? `${input.botName} is live` : `${input.botName} is offline`,
        message: input.live
            ? "Anyone with the link can now ask it questions. Share the link, the QR poster or the website button."
            : "The public page now says it is not found. Go live again from Share when it is ready.",
        type: input.live ? ("success" as const) : ("info" as const),
        actionUrl: ROUTES.jawafShare,
        actionLabel: "Open Share",
        metadata: { kind: "jawaf_live", live: input.live },
    })))
}
