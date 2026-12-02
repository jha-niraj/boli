"use client"

import * as React from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Mail, MessageCircle, MessagesSquare, Phone } from "lucide-react"
import { JAWAF_CHANNEL_LABELS, JAWAF_CONTACT_STATUS_LABELS, JAWAF_CONTACT_STATUSES, type JawafContactStatus } from "@repo/boli/jawaf"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { DatePicker } from "@repo/ui/components/ui/date-picker"
import { Label } from "@repo/ui/components/ui/label"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { Textarea } from "@repo/ui/components/ui/textarea"
import { toast } from "@repo/ui/components/ui/toast"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { saveJawafContact } from "@/actions/jawaf/inbox.action"
import { INBOX_KEYS, telHref, whatsAppHref } from "@/components/jawaf/inbox-bits"
import { unwrap } from "@/components/jawaf/keys"
import { ROUTES } from "@/lib/navigation"
import { formatDateTime } from "@/lib/platform-display"
import type { JawafContactRow, JawafMemberOption } from "@/types/jawaf-inbox"

const NOBODY = "nobody"
const INTENT_WORD = { high: "Ready to buy", medium: "Interested", low: "Just asking" } as const

/**
 * One contact in the non-modal right sheet (rows carry data-sheet-keep-open, so another row SWAPS it): what the visitor
 * left, Call / WhatsApp / Email, then the owner's follow-up - status, date, assignee, notes - saved together. The
 * conversation is one press away.
 */
export function ContactSheet({ botId, contact, members, open, onOpenChange, onExitComplete, canEdit }: {
    botId: string
    contact: JawafContactRow | null
    members: JawafMemberOption[]
    open: boolean
    onOpenChange: (open: boolean) => void
    onExitComplete: () => void
    canEdit: boolean
}) {
    const queryClient = useQueryClient()
    const [status, setStatus] = React.useState<JawafContactStatus>("new")
    const [followUp, setFollowUp] = React.useState("")
    const [assignee, setAssignee] = React.useState(NOBODY)
    const [notes, setNotes] = React.useState("")

    // A different contact (a row swap) loads its own values; a save of the same contact keeps what is on screen.
    const id = contact?.id ?? null
    React.useEffect(() => {
        if (!contact) return
        setStatus(contact.status)
        setFollowUp(contact.followUpDay ?? "")
        setAssignee(contact.assignedToId ?? NOBODY)
        setNotes(contact.notes)
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id])

    const save = useMutation({
        mutationFn: async () => {
            if (!contact) throw new Error("Nothing to save.")
            return unwrap(await saveJawafContact({
                botId, id: contact.id, status, notes, followUpDay: followUp || null, assignedToId: assignee === NOBODY ? null : assignee,
            }), "The contact could not be saved.")
        },
        onSuccess: async (saved) => {
            const assignedNew = saved.assignedToId && saved.assignedToId !== contact?.assignedToId
            toast.success("Saved", assignedNew ? { description: `${saved.assignedToName ?? "They"} will see it in their notifications.` } : undefined)
            await queryClient.invalidateQueries({ queryKey: INBOX_KEYS.contacts(botId) })
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The contact could not be saved."),
    })

    const tel = contact?.phone ? telHref(contact.phone) : null
    const wa = contact?.phone ? whatsAppHref(contact.phone) : null
    // An assignee who left the workspace still shows by name.
    const options = contact?.assignedToId && !members.some((m) => m.id === contact.assignedToId)
        ? [...members, { id: contact.assignedToId, name: contact.assignedToName ?? "A former member", email: "" }]
        : members

    return (
        <Sheet open={open} onOpenChange={onOpenChange} onExitComplete={onExitComplete}>
            <SheetContent side="right" className="flex w-full flex-col gap-4 sm:max-w-lg" data-sheet-keep-open="">
                <SheetHeader>
                    <SheetTitle className="truncate">{contact?.name ?? contact?.phone ?? contact?.email ?? "Contact"}</SheetTitle>
                    <SheetDescription className="truncate">
                        {contact ? `Left on ${formatDateTime(contact.createdAt)} through ${JAWAF_CHANNEL_LABELS[contact.channel]}` : ""}
                    </SheetDescription>
                </SheetHeader>
                <form className="flex min-h-0 flex-1 flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (canEdit && !save.isPending) save.mutate() }}>
                    <ScrollArea orientation="vertical" className="-mx-6 min-h-0 flex-1">
                        {contact ? (
                            <div className="flex min-w-0 flex-col gap-5 px-6 pb-2">
                                <div className="flex flex-wrap gap-2">
                                    {tel ? (
                                        <Button asChild size="sm" variant="outline" className="cursor-pointer gap-1.5">
                                            <a href={tel}><Phone className="h-3.5 w-3.5" /> Call</a>
                                        </Button>
                                    ) : null}
                                    {wa ? (
                                        <Button asChild size="sm" variant="outline" className="cursor-pointer gap-1.5">
                                            <a href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>
                                        </Button>
                                    ) : null}
                                    {contact.email ? (
                                        <Button asChild size="sm" variant="outline" className="cursor-pointer gap-1.5">
                                            <a href={`mailto:${contact.email}`}><Mail className="h-3.5 w-3.5" /> Email</a>
                                        </Button>
                                    ) : null}
                                    {contact.conversationId ? (
                                        <Button asChild size="sm" variant="outline" className="cursor-pointer gap-1.5">
                                            <AppLink href={`${ROUTES.jawafConversations}?c=${encodeURIComponent(contact.conversationId)}`}>
                                                <MessagesSquare className="h-3.5 w-3.5" /> Open conversation
                                            </AppLink>
                                        </Button>
                                    ) : null}
                                </div>

                                <dl className="flex min-w-0 flex-col divide-y divide-neutral-200 rounded-2xl border border-neutral-200 px-4 dark:divide-neutral-800 dark:border-neutral-800">
                                    {contact.fields.length ? contact.fields.map((f) => (
                                        <div key={f.key} className="grid min-w-0 grid-cols-[8rem_minmax(0,1fr)] gap-3 py-2 text-sm">
                                            <dt className="truncate text-xs leading-5 text-neutral-600 dark:text-neutral-400">{f.label}</dt>
                                            <dd className="min-w-0 break-words text-neutral-900 dark:text-neutral-100">{f.value}</dd>
                                        </div>
                                    )) : <p className="py-3 text-sm text-neutral-600 dark:text-neutral-400">No details were left.</p>}
                                    {contact.intent ? (
                                        <div className="grid min-w-0 grid-cols-[8rem_minmax(0,1fr)] gap-3 py-2 text-sm">
                                            <dt className="truncate text-xs leading-5 text-neutral-600 dark:text-neutral-400">How keen</dt>
                                            <dd className="text-neutral-900 dark:text-neutral-100">{INTENT_WORD[contact.intent]}</dd>
                                        </div>
                                    ) : null}
                                </dl>
                                {contact.summary ? <p className="text-sm text-neutral-700 dark:text-neutral-300">{contact.summary}</p> : null}

                                <div className="grid gap-4 sm:grid-cols-2">
                                    <div className="grid min-w-0 gap-1.5">
                                        <Label htmlFor="contact-status">Status</Label>
                                        <Select value={status} onValueChange={(v) => setStatus(v as JawafContactStatus)} disabled={!canEdit}>
                                            <SelectTrigger id="contact-status" className="h-9 w-full cursor-pointer"><SelectValue /></SelectTrigger>
                                            <SelectContent emptyMessage="No statuses">
                                                {JAWAF_CONTACT_STATUSES.map((s) => <SelectItem key={s} value={s}>{JAWAF_CONTACT_STATUS_LABELS[s]}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid min-w-0 gap-1.5">
                                        <Label htmlFor="contact-followup">Follow up on</Label>
                                        <div className="flex min-w-0 items-center gap-1">
                                            <DatePicker id="contact-followup" value={followUp} onChange={setFollowUp} placeholder="No date" className="min-w-0 flex-1" disabled={!canEdit} />
                                            {followUp && canEdit ? (
                                                <Button type="button" variant="ghost" size="sm" className="shrink-0 cursor-pointer" onClick={() => setFollowUp("")}>Clear</Button>
                                            ) : null}
                                        </div>
                                    </div>
                                </div>
                                <div className="grid min-w-0 gap-1.5">
                                    <Label htmlFor="contact-assignee">Assigned to</Label>
                                    <Select value={assignee} onValueChange={setAssignee} disabled={!canEdit}>
                                        <SelectTrigger id="contact-assignee" className="h-9 w-full cursor-pointer"><SelectValue /></SelectTrigger>
                                        <SelectContent emptyMessage="Nobody else in this workspace can use Jawaf">
                                            <SelectItem value={NOBODY}>Nobody yet</SelectItem>
                                            {options.map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-xs text-neutral-600 dark:text-neutral-400">They get a notification in Boli when you save.</p>
                                </div>
                                <div className="grid min-w-0 gap-1.5">
                                    <Label htmlFor="contact-notes">Notes</Label>
                                    <Textarea
                                        id="contact-notes"
                                        value={notes}
                                        onChange={(e) => setNotes(e.target.value)}
                                        placeholder="Called on Sunday, wants the evening batch..."
                                        maxLength={5000}
                                        className="min-h-24 text-sm field-sizing-content"
                                        disabled={!canEdit}
                                    />
                                </div>
                                {!canEdit ? <p className="text-xs text-neutral-600 dark:text-neutral-400">You can see contacts here; ask the workspace owner for "Answer questions" access to follow up.</p> : null}
                            </div>
                        ) : null}
                    </ScrollArea>
                    <SheetFooter>
                        <Button type="button" variant="outline" className="cursor-pointer" onClick={() => onOpenChange(false)}>Close</Button>
                        {canEdit ? (
                            <Button type="submit" className="cursor-pointer gap-2" disabled={!contact || save.isPending}>
                                {save.isPending ? <><InlineLoader size={14} label="Saving" /> Saving...</> : "Save changes"}
                            </Button>
                        ) : null}
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    )
}
