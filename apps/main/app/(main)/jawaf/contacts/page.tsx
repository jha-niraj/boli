import type { Metadata } from "next"
import { Page } from "@repo/ui/components/ui/page"
import { JawafNoBot } from "@/components/jawaf/no-bot"
import { ROUTES } from "@/lib/navigation"
import { getJawafContext } from "@/lib/jawaf/current-bot"
import { listBotContacts } from "@/lib/jawaf/inbox"
import { jawafGuard } from "../_components/jawaf-guard"
import { JAWAF_PAGES } from "../_components/jawaf-pages"
import { ContactsView } from "./_components/contacts-view"

export const metadata: Metadata = { title: "Contacts - Jawaf" }

/**
 * /jawaf/contacts - people who left their details with the selected bot (plan/repo/polish/jawaf-complete-round.md task
 * B): status, follow-up date, notes, assignee, CSV export. Read here, seeding the client query. `?c=<id>` opens one.
 */
export default async function JawafContactsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { userId } = await jawafGuard(ROUTES.jawafContacts)
    const [ctx, sp] = await Promise.all([getJawafContext(userId), searchParams])
    const copy = JAWAF_PAGES.contacts
    if (!ctx.bot) {
        return (
            <Page title={copy.title} description={copy.description} body="page">
                <JawafNoBot what="Contacts are visitors who left their name and number with your bot. Set up a bot and share it to collect them." />
            </Page>
        )
    }
    const data = await listBotContacts(ctx.bot)
    const c = Array.isArray(sp.c) ? sp.c[0] : sp.c
    return <ContactsView key={ctx.bot.id} botId={ctx.bot.id} userId={userId} initialData={data} openId={c?.trim() || null} can={ctx.can} />
}
