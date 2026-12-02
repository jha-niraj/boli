import type { Metadata } from "next"
import { Page } from "@repo/ui/components/ui/page"
import { JawafNoBot } from "@/components/jawaf/no-bot"
import { ROUTES } from "@/lib/navigation"
import { getJawafContext } from "@/lib/jawaf/current-bot"
import { shareState } from "@/lib/jawaf/share"
import { jawafGuard } from "../_components/jawaf-guard"
import { JAWAF_PAGES } from "../_components/jawaf-pages"
import { ShareView } from "./_components/share-view"

export const metadata: Metadata = { title: "Share - Jawaf" }

/**
 * /jawaf/share - go live, then share. A draft bot shows the go-live checklist (one source read + About approved) and
 * the Go live button; a live bot shows its state with Take offline and the tabs Link / QR poster / Website / API (?tab=).
 * The state is read here and seeds the client query.
 */
export default async function JawafSharePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { userId } = await jawafGuard(ROUTES.jawafShare)
    const [ctx, sp] = await Promise.all([getJawafContext(userId), searchParams])
    const copy = JAWAF_PAGES.share
    if (!ctx.bot) {
        return (
            <Page title={copy.title} description={copy.description} width="reading" body="page">
                <JawafNoBot what="Share is where your bot goes live and you get its link, a QR poster to print and a button for your website." />
            </Page>
        )
    }
    const state = await shareState(ctx.bot)
    return <ShareView key={ctx.bot.id} initial={state} initialTab={sp.tab} canManage={ctx.can.manage} />
}
