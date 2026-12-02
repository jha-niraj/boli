import type { Metadata } from "next"
import { requireAdminPage } from "@/lib/admin-session"
import { listConversations } from "@/lib/jawaf"
import { ConversationsView } from "./_components/conversations-view"

export const metadata: Metadata = { title: "Conversations" }

type SearchParams = Promise<Record<string, string | string[] | undefined>>

/** Jawaf > Conversations (plan/repo/polish/staging-polish-jawaf-live.md task 11). `?c=<id>` opens one in the sheet. */
export default async function ConversationsPage({ searchParams }: { searchParams: SearchParams }) {
    await requireAdminPage("jawaf")
    const [sp, data] = await Promise.all([searchParams, listConversations()])
    const c = Array.isArray(sp.c) ? sp.c[0] : sp.c
    return <ConversationsView initialData={data} openId={c ?? null} />
}
