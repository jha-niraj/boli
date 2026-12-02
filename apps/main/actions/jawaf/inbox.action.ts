"use server"

/**
 * Jawaf > Conversations and Contacts (plan/repo/polish/jawaf-complete-round.md task B): the lists, one transcript,
 * Mark handled, saving a contact (status, follow-up, notes, assignee - who gets an in-app notification) and the CSV
 * export. Every export checks the session and the workspace's Jawaf level, then loads the bot through `loadBot`
 * (workspace + bot); the loaders in lib/jawaf/inbox.ts filter by both again.
 */
import { requireSession } from "@repo/auth/next"
import { fail, failWith, ok, type ActionResult } from "@repo/errors"
import { loadBot } from "@/lib/jawaf/bots"
import {
    botContactsCsv, botConversationTranscript, listBotContacts, listBotConversations, setConversationHandled, updateBotContact,
} from "@/lib/jawaf/inbox"
import { ROUTES } from "@/lib/navigation"
import { createNotification } from "@/lib/notifications"
import { requireWorkspaceAccess } from "@/lib/workspace"
import { jawafIdSchema } from "@/schemas/jawaf"
import {
    jawafConversationRefSchema, markJawafHandledSchema, saveJawafContactSchema, type JawafConversationRefInput, type MarkJawafHandledInput,
    type SaveJawafContactInput,
} from "@/schemas/jawaf-inbox"
import type { JawafContactRow, JawafContactsData, JawafConversationsData, JawafCsvFile, JawafTranscript } from "@/types/jawaf-inbox"

export async function getJawafConversations(botId: string): Promise<ActionResult<JawafConversationsData>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await listBotConversations(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.inbox.conversations")
    }
}

export async function getJawafConversation(input: JawafConversationRefInput): Promise<ActionResult<JawafTranscript>> {
    try {
        await requireSession()
        const parsed = jawafConversationRefSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That conversation could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        const bot = await loadBot(ws.id, parsed.data.botId)
        return ok(await botConversationTranscript(bot, parsed.data.id))
    } catch (err) {
        return fail(err, "jawaf.inbox.conversation")
    }
}

export async function markJawafConversationHandled(input: MarkJawafHandledInput): Promise<ActionResult<{ handledAt: string | null }>> {
    try {
        const session = await requireSession()
        const parsed = markJawafHandledSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", "That conversation could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "answer")
        const bot = await loadBot(ws.id, parsed.data.botId)
        return ok(await setConversationHandled(bot, parsed.data.id, parsed.data.handled, session.user.id))
    } catch (err) {
        return fail(err, "jawaf.inbox.handled")
    }
}

export async function getJawafContacts(botId: string): Promise<ActionResult<JawafContactsData>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await listBotContacts(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.inbox.contacts")
    }
}

/** Save status, follow-up day, notes and assignee. A new assignee (not the person saving) is notified in the app. */
export async function saveJawafContact(input: SaveJawafContactInput): Promise<ActionResult<JawafContactRow>> {
    try {
        const session = await requireSession()
        const parsed = saveJawafContactSchema.safeParse(input)
        if (!parsed.success) return failWith("validation", parsed.error.issues[0]?.message ?? "Check the contact's details.")
        const ws = await requireWorkspaceAccess("jawaf", "answer")
        const bot = await loadBot(ws.id, parsed.data.botId)
        const { before, after } = await updateBotContact(bot, parsed.data.id, {
            status: parsed.data.status,
            notes: parsed.data.notes.trim(),
            followUpDay: parsed.data.followUpDay,
            assignedToId: parsed.data.assignedToId,
        })
        if (after.assignedToId && after.assignedToId !== before.assignedToId && after.assignedToId !== session.user.id) {
            const who = after.name ?? after.phone ?? after.email ?? "A visitor"
            await createNotification({
                userId: after.assignedToId,
                title: "A contact was assigned to you",
                message: `${session.user.name || "A teammate"} asked you to follow up with ${who} from ${bot.name} (${ws.name}).`,
                actionUrl: `${ROUTES.jawafContacts}?c=${encodeURIComponent(after.id)}`,
                actionLabel: "Open contact",
            })
        }
        return ok(after)
    } catch (err) {
        return fail(err, "jawaf.inbox.contact.save")
    }
}

/** Every contact of the bot as a CSV (the browser saves it). */
export async function exportJawafContactsCsv(botId: string): Promise<ActionResult<JawafCsvFile>> {
    try {
        await requireSession()
        const id = jawafIdSchema.safeParse(botId)
        if (!id.success) return failWith("validation", "That bot could not be found.")
        const ws = await requireWorkspaceAccess("jawaf", "view")
        return ok(await botContactsCsv(await loadBot(ws.id, id.data)))
    } catch (err) {
        return fail(err, "jawaf.inbox.contacts.csv")
    }
}
