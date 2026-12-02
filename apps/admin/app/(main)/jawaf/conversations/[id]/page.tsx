import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { isAppError } from "@repo/errors"
import { requireAdminPage } from "@/lib/admin-session"
import { conversationTranscript } from "@/lib/jawaf"
import { jawafIdSchema } from "@/schemas/jawaf"
import { ConversationView } from "./_components/conversation-view"

export const metadata: Metadata = { title: "Conversation" }

type Params = Promise<{ id: string }>

/**
 * One visitor conversation of ANY bot (owner, 2026-12-03): the transcript with sources, script and ratings, the
 * visitor's contact card, channel, times, back to the prospect (demo) or to Jawaf > Conversations.
 */
export default async function ConversationPage({ params }: { params: Params }) {
    await requireAdminPage("jawaf")
    const { id } = await params
    const parsed = jawafIdSchema.safeParse(id)
    if (!parsed.success) notFound()
    let t
    try {
        t = await conversationTranscript(parsed.data)
    } catch (err) {
        if (isAppError(err) && err.kind === "notfound") notFound()
        throw err
    }
    return <ConversationView t={t} />
}
