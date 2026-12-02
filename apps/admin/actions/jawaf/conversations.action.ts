"use server"

/**
 * Jawaf > Conversations: every bot's visitor conversations (owner, 2026-12-03: all bots, in full) and one transcript
 * for the right sheet. Each export checks the admin and the `jawaf` module itself and returns ActionResult.
 */
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { requireAdminAction } from "../guard"
import { conversationTranscript, listConversations } from "@/lib/jawaf"
import { jawafIdSchema } from "@/schemas/jawaf"
import type { ConversationsData, ConversationTranscript } from "@/types/jawaf"

export async function getJawafConversations(): Promise<ActionResult<ConversationsData>> {
    try {
        await requireAdminAction("jawaf", "read")
        return ok(await listConversations())
    } catch (err) {
        return fail(err, "jawaf.conversations.list")
    }
}

export async function getJawafConversation(id: string): Promise<ActionResult<ConversationTranscript>> {
    try {
        await requireAdminAction("jawaf", "read")
        const parsed = jawafIdSchema.safeParse(id)
        if (!parsed.success) return failWith("validation", "That conversation could not be found.")
        return ok(await conversationTranscript(parsed.data))
    } catch (err) {
        return fail(err, "jawaf.conversations.one")
    }
}
