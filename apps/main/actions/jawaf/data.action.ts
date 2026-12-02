"use server"

/**
 * Jawaf > Your data (plan/repo/polish/jawaf-complete-round.md task E): what is stored, the JSON export and the two
 * deletes (owner decision 2026-12-03). The summary is for anyone with Jawaf; the export and the deletes are for the
 * workspace owner or a member with Jawaf "Settings" (manage) - an owner always has it. Each delete re-reads the session
 * fresh and compares the typed name with the bot's name on the server.
 */
import { requireSession } from "@repo/auth/next"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { loadBot, type BotRow } from "@/lib/jawaf/bots"
import { botDataSummary, deleteBotConversations, deleteBotEverything, exportBotData } from "@/lib/jawaf/data"
import { requireWorkspaceAccess } from "@/lib/workspace"
import { jawafIdSchema } from "@/schemas/jawaf"
import { jawafDataDeleteSchema, type JawafDataDeleteInput } from "@/schemas/jawaf-data"
import type { JawafDataSummary, JawafDeleteResult, JawafExportFile } from "@/types/jawaf-insights"

const sameName = (bot: BotRow, typed: string) => typed.trim().toLowerCase() === bot.name.trim().toLowerCase()

export async function getJawafDataSummary(botId: string): Promise<ActionResult<JawafDataSummary>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await botDataSummary(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.data.summary")
    }
}

/** Everything for the bot as one JSON file (the browser saves it). */
export async function exportJawafBotData(botId: string): Promise<ActionResult<JawafExportFile>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        return ok(await exportBotData(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.data.export")
    }
}

/** Delete every conversation and contact of the bot; the bot and its knowledge stay. */
export async function deleteJawafConversationsData(input: JawafDataDeleteInput): Promise<ActionResult<JawafDeleteResult>> {
    try {
        await requireSession({ fresh: true })
        const parsed = jawafDataDeleteSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Type the bot's name to confirm.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        const bot = await loadBot(ws.id, parsed.data.botId)
        if (!sameName(bot, parsed.data.confirmName)) return failWith("validation", `Type ${bot.name} exactly to confirm.`)
        return ok(await deleteBotConversations(bot))
    } catch (err) {
        return fail(err, "jawaf.data.deleteConversations")
    }
}

/** Delete the bot and everything under it, its files in storage included. */
export async function deleteJawafBotEverything(input: JawafDataDeleteInput): Promise<ActionResult<{ id: string; filesFailed: number }>> {
    try {
        await requireSession({ fresh: true })
        const parsed = jawafDataDeleteSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Type the bot's name to confirm.")
        const ws = await requireWorkspaceAccess("jawaf", "manage")
        const bot = await loadBot(ws.id, parsed.data.botId)
        if (!sameName(bot, parsed.data.confirmName)) return failWith("validation", `Type ${bot.name} exactly to confirm.`)
        const { filesFailed } = await deleteBotEverything(bot)
        return ok({ id: bot.id, filesFailed })
    } catch (err) {
        return fail(err, "jawaf.data.deleteBot")
    }
}
