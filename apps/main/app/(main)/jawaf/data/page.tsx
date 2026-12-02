import type { Metadata } from "next"
import { Page } from "@repo/ui/components/ui/page"
import { JawafNoBot } from "@/components/jawaf/no-bot"
import { ROUTES } from "@/lib/navigation"
import { getJawafContext } from "@/lib/jawaf/current-bot"
import { botDataSummary } from "@/lib/jawaf/data"
import { jawafGuard } from "../_components/jawaf-guard"
import { JAWAF_PAGES } from "../_components/jawaf-pages"
import { DataView } from "./_components/data-view"

export const metadata: Metadata = { title: "Your data - Jawaf" }

/**
 * /jawaf/data - where the selected bot's data lives, a download of all of it, and the two deletes
 * (plan/repo/polish/jawaf-complete-round.md task E). Anyone with Jawaf reads it; downloading and deleting need the
 * workspace owner or Jawaf Settings access (the actions check it again).
 */
export default async function JawafDataPage() {
    const { userId } = await jawafGuard(ROUTES.jawafData)
    const ctx = await getJawafContext(userId)
    const copy = JAWAF_PAGES.data
    if (!ctx.bot) {
        return (
            <Page title={copy.title} description={copy.description} width="reading" body="page">
                <JawafNoBot what="This page shows where your bot's knowledge, conversations and contacts are kept, and lets you download or delete them. Set up a bot first." />
            </Page>
        )
    }
    const summary = await botDataSummary(ctx.bot)
    return <DataView key={ctx.bot.id} botId={ctx.bot.id} botName={ctx.bot.name} initialData={summary} can={ctx.can} />
}
