"use server"

/**
 * Jawaf > Insights (plan/repo/polish/jawaf-complete-round.md task E): one read for the selected bot and window. Checks
 * the session and the workspace's Jawaf level (view), then loads the bot through `loadBot` (workspace + bot).
 */
import { requireSession } from "@repo/auth/next"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { loadBot } from "@/lib/jawaf/bots"
import { getBotInsights } from "@/lib/jawaf/insights"
import { requireWorkspaceAccess } from "@/lib/workspace"
import { jawafInsightsSchema, type JawafInsightsInput } from "@/schemas/jawaf-data"
import type { JawafInsightsData } from "@/types/jawaf-insights"

export async function getJawafInsights(input: JawafInsightsInput): Promise<ActionResult<JawafInsightsData>> {
    try {
        await requireSession()
        const parsed = jawafInsightsSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "Pick 7, 30 or 90 days.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        const bot = await loadBot(ws.id, parsed.data.botId)
        return ok(await getBotInsights(bot, parsed.data.windowDays))
    } catch (err) {
        return fail(err, "jawaf.insights")
    }
}
