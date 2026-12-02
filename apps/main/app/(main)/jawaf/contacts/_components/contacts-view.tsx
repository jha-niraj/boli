"use client"

import * as React from "react"
import { useMutation, useQuery } from "@tanstack/react-query"
import { CalendarClock, CircleDot, Download, Search, Trophy, Users, XCircle } from "lucide-react"
import { JAWAF_CONTACT_STATUS_LABELS, JAWAF_CONTACT_STATUSES, type JawafContactStatus } from "@repo/boli/jawaf"
import { downloadCsv } from "@repo/core/documents"
import { Button } from "@repo/ui/components/ui/button"
import { Input } from "@repo/ui/components/ui/input"
import { Page } from "@repo/ui/components/ui/page"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { StatBand } from "@repo/ui/components/ui/stat-band"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/components/ui/table"
import { toast } from "@repo/ui/components/ui/toast"
import { useDebounce } from "@repo/ui/hooks/use-debounce"
import { cn } from "@repo/ui/lib/utils"
import { exportJawafContactsCsv, getJawafContacts } from "@/actions/jawaf/inbox.action"
import { BoliEmpty } from "@/components/empty/boli-empty"
import { ContactStatusBadge, InboxTable, INBOX_KEYS } from "@/components/jawaf/inbox-bits"
import { JAWAF_CARD, unwrap } from "@/components/jawaf/keys"
import type { JawafCan } from "@/lib/jawaf/current-bot"
import { formatDateTime, formatDayKey } from "@/lib/platform-display"
import type { JawafContactRow, JawafContactsData } from "@/types/jawaf-inbox"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"
import { ContactSheet } from "./contact-sheet"

/** "due" = a follow-up date today or earlier on a contact still open (New or Contacted). */
type Show = "all" | "due" | JawafContactStatus
const isOpen = (r: JawafContactRow) => r.status === "new" || r.status === "contacted"
const isDue = (r: JawafContactRow, today: string) => isOpen(r) && !!r.followUpDay && r.followUpDay <= today
type Who = "anyone" | "me" | "nobody" | string

const fmtInt = (n: number) => n.toLocaleString("en-US")

/**
 * Jawaf > Contacts for the selected bot, all time: the band (its cells filter), search, Status and Assigned filters,
 * the bounded table; a row opens the contact in the right sheet (swaps on another row) to call, WhatsApp, set the
 * status, follow-up date, assignee and notes. Export CSV holds every contact of the bot.
 */
export function ContactsView({ botId, userId, initialData, openId, can }: { botId: string; userId: string; initialData: JawafContactsData; openId: string | null; can: JawafCan }) {
    const copy = JAWAF_PAGES.contacts
    const [show, setShow] = React.useState<Show>("all")
    const [who, setWho] = React.useState<Who>("anyone")
    const [search, setSearch] = React.useState("")
    const q = useDebounce(search.trim().toLowerCase(), 200)
    const [selected, setSelected] = React.useState<string | null>(openId)
    const [sheetOpen, setSheetOpen] = React.useState(!!openId)

    const list = useQuery({
        queryKey: INBOX_KEYS.contacts(botId),
        queryFn: async () => unwrap(await getJawafContacts(botId), "The contacts could not be read."),
        initialData,
    })
    const { rows: all, members, today, capped } = list.data

    const exportCsv = useMutation({
        mutationFn: async () => unwrap(await exportJawafContactsCsv(botId), "The export could not be made."),
        onSuccess: (f) => {
            downloadCsv(f.csv, f.filename)
            toast.success(`Exported ${fmtInt(f.rows)} ${f.rows === 1 ? "contact" : "contacts"}`)
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The export could not be made."),
    })

    const count = (s: JawafContactStatus) => all.filter((r) => r.status === s).length
    const due = all.filter((r) => isDue(r, today)).length
    const rows = all.filter((r) => {
        if (show === "due" ? !isDue(r, today) : show !== "all" && r.status !== show) return false
        if (who === "me" && r.assignedToId !== userId) return false
        if (who === "nobody" && r.assignedToId) return false
        if (who !== "anyone" && who !== "me" && who !== "nobody" && r.assignedToId !== who) return false
        return !q || [r.name, r.phone, r.email, r.notes, ...r.fields.map((f) => f.value)].some((v) => (v ?? "").toLowerCase().includes(q))
    })
    const toggle = (s: Show) => setShow((cur) => (cur === s ? "all" : s))
    const open = (id: string) => { setSelected(id); setSheetOpen(true) }
    const filtered = show !== "all" || who !== "anyone" || !!q
    const contact = all.find((r) => r.id === selected) ?? null

    return (
        <Page
            title={copy.title}
            description={copy.description}
            actions={[{
                key: "export",
                label: "Export CSV",
                icon: <Download className="h-3.5 w-3.5" />,
                variant: "outline",
                onClick: () => exportCsv.mutate(),
                pending: exportCsv.isPending,
                disabled: all.length === 0,
                title: "Every contact of this bot, with your status, follow-up dates, assignees and notes",
            }]}
        >
            <StatBand
                items={[
                    { key: "all", icon: Users, label: "Contacts", value: fmtInt(all.length), hint: capped ? "newest shown" : "all time", onClick: () => setShow("all"), active: show === "all" },
                    { key: "new", icon: CircleDot, label: "New", value: fmtInt(count("new")), hint: "not contacted yet", onClick: () => toggle("new"), active: show === "new" },
                    { key: "due", icon: CalendarClock, label: "Follow up due", value: fmtInt(due), hint: "today or earlier", tone: due ? ("amber" as const) : undefined, onClick: () => toggle("due"), active: show === "due" },
                    { key: "won", icon: Trophy, label: JAWAF_CONTACT_STATUS_LABELS.converted, value: fmtInt(count("converted")), onClick: () => toggle("converted"), active: show === "converted" },
                    { key: "lost", icon: XCircle, label: JAWAF_CONTACT_STATUS_LABELS.not_interested, value: fmtInt(count("not_interested")), onClick: () => toggle("not_interested"), active: show === "not_interested" },
                ]}
            />
            <div className="flex min-w-0 items-center gap-2">
                <div className="relative min-w-0 flex-1 sm:max-w-xs">
                    <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search names, numbers or notes" aria-label="Search contacts" className="h-9 pl-8 text-sm" />
                </div>
                <Select value={show} onValueChange={(v) => setShow(v as Show)}>
                    <SelectTrigger size="sm" className="w-[150px] shrink-0 cursor-pointer" aria-label="Status"><SelectValue /></SelectTrigger>
                    <SelectContent emptyMessage="No statuses">
                        <SelectItem value="all">Every status</SelectItem>
                        <SelectItem value="due">Follow up due</SelectItem>
                        {JAWAF_CONTACT_STATUSES.map((s) => <SelectItem key={s} value={s}>{JAWAF_CONTACT_STATUS_LABELS[s]}</SelectItem>)}
                    </SelectContent>
                </Select>
                <Select value={who} onValueChange={setWho}>
                    <SelectTrigger size="sm" className="hidden w-[160px] shrink-0 cursor-pointer sm:flex" aria-label="Assigned to"><SelectValue /></SelectTrigger>
                    <SelectContent emptyMessage="No members">
                        <SelectItem value="anyone">Anyone</SelectItem>
                        <SelectItem value="me">Assigned to me</SelectItem>
                        <SelectItem value="nobody">Not assigned</SelectItem>
                        {members.filter((m) => m.id !== userId).map((m) => <SelectItem key={m.id} value={m.id}>{m.name}</SelectItem>)}
                    </SelectContent>
                </Select>
                {filtered ? (
                    <Button size="sm" variant="ghost" className="hidden shrink-0 cursor-pointer sm:inline-flex" onClick={() => { setShow("all"); setWho("anyone"); setSearch("") }}>Clear</Button>
                ) : null}
                <p className="ms-auto hidden shrink-0 text-xs text-neutral-600 tabular-nums md:block dark:text-neutral-400">
                    {fmtInt(rows.length)} shown{capped ? " - the newest 2,000 (the export has all)" : ""}
                </p>
            </div>
            {rows.length === 0 ? (
                <div className={JAWAF_CARD}>
                    <BoliEmpty
                        kind={all.length ? "search" : "conversations"}
                        title={all.length ? "No contacts match" : "No contacts yet"}
                        description={all.length
                            ? "Change the search or the filters."
                            : "When a visitor asks for a call back, or your bot cannot answer, it offers a short form. The details they leave show here."}
                    />
                </div>
            ) : (
                <InboxTable minWidth="min-w-[60rem]">
                    <Table scroller="parent">
                        <TableHeader sticky>
                            <TableRow>
                                <TableHead>Name</TableHead>
                                <TableHead>Phone</TableHead>
                                <TableHead>Interested in</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>Follow up</TableHead>
                                <TableHead>Assigned to</TableHead>
                                <TableHead>Left on</TableHead>
                                <TableHead pin="end"><span className="sr-only">Open</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => {
                                const interest = r.fields.find((f) => f.key === "interest")?.value ?? r.summary
                                const overdue = isDue(r, today)
                                return (
                                    <TableRow key={r.id} data-sheet-keep-open="" className="cursor-pointer" data-state={sheetOpen && selected === r.id ? "selected" : undefined} onClick={() => open(r.id)}>
                                        <TableCell className="max-w-[200px]">
                                            <p className="truncate text-sm text-neutral-900 dark:text-white">{r.name ?? r.email ?? <span className="text-neutral-500">No name</span>}</p>
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap text-sm tabular-nums text-neutral-800 dark:text-neutral-200">{r.phone ?? "-"}</TableCell>
                                        <TableCell className="max-w-[240px]">
                                            <p className="truncate text-sm text-neutral-700 dark:text-neutral-300" title={interest ?? undefined}>{interest ?? "-"}</p>
                                        </TableCell>
                                        <TableCell><ContactStatusBadge status={r.status} /></TableCell>
                                        <TableCell className={cn("whitespace-nowrap text-sm", overdue ? "text-amber-700 dark:text-amber-400" : "text-neutral-700 dark:text-neutral-300")}>
                                            {r.followUpDay ? formatDayKey(r.followUpDay) : "-"}
                                        </TableCell>
                                        <TableCell className="max-w-[160px]">
                                            <p className="truncate text-sm text-neutral-700 dark:text-neutral-300">{r.assignedToId === userId ? "You" : r.assignedToName ?? "-"}</p>
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap text-sm text-neutral-600 dark:text-neutral-400">{formatDateTime(r.createdAt)}</TableCell>
                                        <TableCell pin="end" className="text-right">
                                            <Button size="sm" variant="outline" className="cursor-pointer" data-sheet-keep-open="" onClick={(e) => { e.stopPropagation(); open(r.id) }}>Open</Button>
                                        </TableCell>
                                    </TableRow>
                                )
                            })}
                        </TableBody>
                    </Table>
                </InboxTable>
            )}
            <ContactSheet
                botId={botId}
                contact={contact}
                members={members}
                open={sheetOpen && !!contact}
                onOpenChange={setSheetOpen}
                onExitComplete={() => setSelected(null)}
                canEdit={can.answer}
            />
        </Page>
    )
}
