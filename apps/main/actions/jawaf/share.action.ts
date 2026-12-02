"use server"

/**
 * Jawaf Share: read the go-live state, go live, take offline (plan/repo/polish/jawaf-complete-round.md task A). Every
 * export checks the session and the workspace's Jawaf level itself and returns ActionResult. Going live or offline
 * needs the manage level (the same as every other bot setting).
 */
import { after } from "next/server"
import { requireSession } from "@repo/auth/next"
import { and, db, eq } from "@repo/db"
import { jawafBot } from "@repo/db/schema"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { loadBot } from "@/lib/jawaf/bots"
import { goLiveCheck, missingSentence, notifyLiveChange, shareState } from "@/lib/jawaf/share"
import { requireWorkspaceAccess } from "@/lib/workspace"
import { jawafIdSchema } from "@/schemas/jawaf"
import { jawafWidgetSitesSchema } from "@/schemas/jawaf-widget"
import type { JawafShareState } from "@/types/jawaf-share"

export async function getJawafShareState(botId: string): Promise<ActionResult<JawafShareState>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await shareState(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.share.state")
    }
}

/** Draft -> live, only when the checklist is complete. Pressing twice is fine (already live = ok). */
export async function goJawafLive(botId: string): Promise<ActionResult<JawafShareState>> {
    try {
        const session = await requireSession({ fresh: true })
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        const bot = await loadBot(ws.id, id.data)
        if (bot.status !== "live") {
            const check = await goLiveCheck(bot.id)
            if (!check.ready) return failWith("validation", missingSentence(check))
            const [row] = await db.update(jawafBot).set({ status: "live", updatedAt: new Date() })
                .where(and(eq(jawafBot.id, bot.id), eq(jawafBot.workspaceId, ws.id), eq(jawafBot.status, "draft"))).returning()
            if (row) after(() => notifyLiveChange({ workspaceId: ws.id, actorId: session.user.id, botName: bot.name, live: true }).catch((e) => console.error("[jawaf] live notification failed", e instanceof Error ? e.message : e)))
            return ok(await shareState(row ?? bot))
        }
        return ok(await shareState(bot))
    } catch (err) {
        return fail(err, "jawaf.share.goLive")
    }
}

/** Live -> draft: the public page, QR code and website button stop answering (the page says not found). */
export async function takeJawafOffline(botId: string): Promise<ActionResult<JawafShareState>> {
    try {
        const session = await requireSession({ fresh: true })
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        const bot = await loadBot(ws.id, id.data)
        const [row] = await db.update(jawafBot).set({ status: "draft", updatedAt: new Date() })
            .where(and(eq(jawafBot.id, bot.id), eq(jawafBot.workspaceId, ws.id), eq(jawafBot.status, "live"))).returning()
        if (row) after(() => notifyLiveChange({ workspaceId: ws.id, actorId: session.user.id, botName: bot.name, live: false }).catch((e) => console.error("[jawaf] offline notification failed", e instanceof Error ? e.message : e)))
        return ok(await shareState(row ?? bot))
    } catch (err) {
        return fail(err, "jawaf.share.offline")
    }
}

/**
 * Share > Website: replace the websites allowed to show the chat bubble (task I2). Manage level. Takes effect at once:
 * the embed page and every widget question read the list on the server.
 */
export async function saveJawafWidgetSites(botId: string, sites: string[]): Promise<ActionResult<JawafShareState>> {
    try {
        await requireSession({ fresh: true })
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const parsed = jawafWidgetSitesSchema.safeParse(sites)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the website addresses and try again.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        const bot = await loadBot(ws.id, id.data)
        const [row] = await db.update(jawafBot).set({ widgetSites: parsed.data, updatedAt: new Date() })
            .where(and(eq(jawafBot.id, bot.id), eq(jawafBot.workspaceId, ws.id))).returning()
        return ok(await shareState(row ?? bot))
    } catch (err) {
        return fail(err, "jawaf.share.widgetSites")
    }
}
