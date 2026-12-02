import type { Metadata } from "next"
import { Page } from "@repo/ui/components/ui/page"
import { JawafNoBot } from "@/components/jawaf/no-bot"
import { ROUTES } from "@/lib/navigation"
import { getJawafContext } from "@/lib/jawaf/current-bot"
import { listBotConversations } from "@/lib/jawaf/inbox"
import { jawafGuard } from "../_components/jawaf-guard"
import { JAWAF_PAGES } from "../_components/jawaf-pages"
import { ConversationsView } from "./_components/conversations-view"

export const metadata: Metadata = { title: "Conversations - Jawaf" }

/**
 * /jawaf/conversations - the selected bot's conversations, last 30 days (plan/repo/polish/jawaf-complete-round.md task
 * B). The list is read here and seeds the client query (same key). `?c=<id>` opens one in the sheet.
 */
export default async function JawafConversationsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { userId } = await jawafGuard(ROUTES.jawafConversations)
    const [ctx, sp] = await Promise.all([getJawafContext(userId), searchParams])
    const copy = JAWAF_PAGES.conversations
    if (!ctx.bot) {
        return (
            <Page title={copy.title} description={copy.description} body="page">
                <JawafNoBot what="Conversations are what visitors ask your bot and how it answered. Set up a bot and share it to see them here." />
            </Page>
        )
    }
    const data = await listBotConversations(ctx.bot)
    const c = Array.isArray(sp.c) ? sp.c[0] : sp.c
    return <ConversationsView key={ctx.bot.id} botId={ctx.bot.id} initialData={data} openId={c?.trim() || null} can={ctx.can} />
}
