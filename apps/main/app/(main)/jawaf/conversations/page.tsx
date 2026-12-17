import type { Metadata } from "next"
import { Page } from "@repo/ui/components/ui/page"
import { JawafNoBot } from "@/components/jawaf/no-bot"
import { ROUTES } from "@/lib/navigation"
import { getJawafContext } from "@/lib/jawaf/current-bot"
import { listBotConversations } from "@/lib/jawaf/inbox"
import { callConversationId } from "@/lib/jawaf/voice/call-detail"
import { jawafGuard } from "../_components/jawaf-guard"
import { JAWAF_PAGES } from "../_components/jawaf-pages"
import { ConversationsView } from "./_components/conversations-view"

export const metadata: Metadata = { title: "Conversations - Jawaf" }

/**
 * /jawaf/conversations - the selected bot's conversations, last 30 days (plan/repo/polish/jawaf-complete-round.md task
 * B). The list is read here and seeds the client query (same key). `?c=<id>` opens one in the sheet; `?call=<id>` opens
 * a voice call's conversation (plan/main/jawaf/jawaf-voice.md task 8), or waits for it when it is not saved yet.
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
    const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 100) || null
    const c = first(sp.c)
    const callId = first(sp.call)
    const [data, callConversation] = await Promise.all([
        listBotConversations(ctx.bot),
        callId && !c ? callConversationId(ctx.bot, callId) : Promise.resolve(null),
    ])
    return (
        <ConversationsView
            key={ctx.bot.id}
            botId={ctx.bot.id}
            initialData={data}
            openId={c ?? callConversation}
            openCallId={callId}
            can={ctx.can}
        />
    )
}
