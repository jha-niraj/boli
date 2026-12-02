import type { Metadata } from "next"
import { Page } from "@repo/ui/components/ui/page"
import { JawafNoBot } from "@/components/jawaf/no-bot"
import { ROUTES } from "@/lib/navigation"
import { getJawafContext } from "@/lib/jawaf/current-bot"
import { getBotInsights } from "@/lib/jawaf/insights"
import { isInsightsWindow, type JawafInsightsWindow } from "@/types/jawaf-insights"
import { jawafGuard } from "../_components/jawaf-guard"
import { JAWAF_PAGES } from "../_components/jawaf-pages"
import { InsightsView } from "./_components/insights-view"

export const metadata: Metadata = { title: "Insights - Jawaf" }

/**
 * /jawaf/insights - what visitors ask the selected bot and how well it answers (plan/repo/polish/jawaf-complete-round.md
 * task E). `?w=7|30|90` (30 by default) is read here and seeds the client query; the client keeps it in the URL.
 */
export default async function JawafInsightsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { userId } = await jawafGuard(ROUTES.jawafInsights)
    const [ctx, sp] = await Promise.all([getJawafContext(userId), searchParams])
    const copy = JAWAF_PAGES.insights
    if (!ctx.bot) {
        return (
            <Page title={copy.title} description={copy.description} body="page">
                <JawafNoBot what="Insights show what visitors ask your bot and how well it answers. Set up a bot and share it to see them." />
            </Page>
        )
    }
    const raw = Number(Array.isArray(sp.w) ? sp.w[0] : sp.w)
    const w: JawafInsightsWindow = isInsightsWindow(raw) ? raw : 30
    const data = await getBotInsights(ctx.bot, w)
    return <InsightsView key={ctx.bot.id} botId={ctx.bot.id} initialData={data} can={ctx.can} />
}
