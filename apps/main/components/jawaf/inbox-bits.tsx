import type { ReactNode } from "react"
import { JAWAF_CONTACT_STATUS_LABELS, type JawafContactStatus } from "@repo/boli/jawaf"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { cn } from "@repo/ui/lib/utils"
import { StateBadge } from "./state-badge"

/**
 * Shared by Jawaf > Conversations and Contacts: the bounded table card, the contact status badge and the Call /
 * WhatsApp link builders. Query keys carry the bot id (`["jawaf", ...]`, so switching bot drops them with JAWAF_ROOT).
 */

export const INBOX_KEYS = {
    conversations: (botId: string) => ["jawaf", "conversations", botId] as const,
    conversation: (botId: string, id: string | null) => ["jawaf", "conversation", botId, id] as const,
    contacts: (botId: string) => ["jawaf", "contacts", botId] as const,
}

const TABLE_CARD = "min-w-0 overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900"
const TABLE_EDGES = "[&_td:first-child]:pl-4 [&_th:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:last-child]:pr-4"

/**
 * A table in its card: rows edge to edge, a ceiling of about 14 rows (48rem) then it scrolls inside, sideways on a
 * phone. Pair with `<Table scroller="parent">` + `<TableHeader sticky>` and `pin="end"` on the row-action column.
 * `minWidth` is a literal Tailwind class (`min-w-[60rem]`).
 */
export function InboxTable({ minWidth, children }: { minWidth: string; children: ReactNode }) {
    return (
        <section className={TABLE_CARD} data-sheet-keep-open="">
            <ScrollArea orientation="both" className="min-w-0" viewportClassName="max-h-[48rem]">
                <div className={cn(minWidth, TABLE_EDGES)}>{children}</div>
            </ScrollArea>
        </section>
    )
}

const STATUS_DOT: Record<JawafContactStatus, "sky" | "amber" | "neutral"> = { new: "sky", contacted: "amber", converted: "neutral", not_interested: "neutral" }

export function ContactStatusBadge({ status }: { status: JawafContactStatus }) {
    return <StateBadge dot={STATUS_DOT[status]}>{JAWAF_CONTACT_STATUS_LABELS[status]}</StateBadge>
}

/** `tel:` link for a stored phone (Nepal mobiles are stored as their 10 digits). */
export function telHref(phone: string): string | null {
    const digits = phone.replace(/\D/g, "")
    if (digits.length < 6) return null
    return `tel:${phone.trim().startsWith("+") ? "+" : ""}${digits}`
}

/** WhatsApp chat link: https://wa.me/<country code + number>. A 10-digit Nepal mobile gets 977 in front. */
export function whatsAppHref(phone: string): string | null {
    let digits = phone.replace(/\D/g, "")
    if (digits.length < 8) return null
    if (digits.length === 10 && digits.startsWith("9")) digits = `977${digits}`
    return `https://wa.me/${digits}`
}

/** Drop the [n] citation markers from an answer (for "Fix this answer"). */
export const stripCitations = (text: string) => text.replace(/\s*\[\d+\]/g, "")
