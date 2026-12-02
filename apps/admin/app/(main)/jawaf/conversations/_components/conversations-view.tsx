"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { CircleCheck, CircleHelp, Contact, MessagesSquare, ThumbsDown } from "lucide-react"
import { JAWAF_CHANNEL_LABELS } from "@repo/boli/jawaf"
import { Button } from "@repo/ui/components/ui/button"
import { Input } from "@repo/ui/components/ui/input"
import { Page } from "@repo/ui/components/ui/page"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { StatBand } from "@repo/ui/components/ui/stat-band"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/components/ui/table"
import { useDebounce } from "@repo/ui/hooks/use-debounce"
import { cn } from "@repo/ui/lib/utils"
import { BoliEmpty } from "@/components/empty/boli-empty"
import { TableCard } from "@/components/table-card"
import { getJawafConversations } from "@/actions/jawaf/conversations.action"
import type { ConversationListRow, ConversationsData } from "@/types/jawaf"
import { fmtDate, fmtInt } from "../../_components/jawaf-bits"
import { SLOW_MS } from "../[id]/_components/conversation-view"
import { ConversationSheet } from "./conversation-sheet"
import { CONVERSATIONS_DESCRIPTION, CONVERSATIONS_TITLE } from "./conversations-skeleton"

export const CONVERSATIONS_KEY = ["jawaf", "conversations"] as const

/** What to look at first (owner: not found, thumbs down, contacts left, slow replies). */
type Focus = "all" | "notfound" | "thumbsdown" | "contacts" | "slow"
type Scope = "all" | "house" | "customer"
/** Visitors = real traffic (default); Playground = tests in Jawaf > Playground (owner, 2026-12-03). */
type Channel = "visitors" | "playground"

const FOCUS: Record<Focus, (r: ConversationListRow) => boolean> = {
    all: () => true,
    notfound: (r) => r.notFound > 0,
    thumbsdown: (r) => r.thumbsDown > 0,
    contacts: (r) => r.contactCaptured,
    slow: (r) => (r.slowestMs ?? 0) > SLOW_MS,
}
const FOCUS_LABEL: Record<Focus, string> = { all: "Everything", notfound: "Not found", thumbsdown: "Thumbs down", contacts: "Contact left", slow: "Slow replies" }

const secs = (ms: number | null) => (ms === null ? "-" : `${(ms / 1000).toFixed(1)} s`)

/**
 * Every visitor conversation across all bots, last 30 days by last message (owner, 2026-12-03: customer bots in full;
 * terms and privacy wording before production). The band's cells filter the table; a row opens the transcript in the
 * right sheet, which swaps when another row is pressed.
 */
export function ConversationsView({ initialData, openId }: { initialData: ConversationsData; openId: string | null }) {
    const [focus, setFocus] = React.useState<Focus>("all")
    const [scope, setScope] = React.useState<Scope>("all")
    const [channel, setChannel] = React.useState<Channel>("visitors")
    const [search, setSearch] = React.useState("")
    const q = useDebounce(search.trim().toLowerCase(), 200)
    const [selected, setSelected] = React.useState<string | null>(openId)
    const [sheetOpen, setSheetOpen] = React.useState(!!openId)

    const list = useQuery({
        queryKey: CONVERSATIONS_KEY,
        queryFn: async () => {
            const r = await getJawafConversations()
            if (!r.success) throw new Error(r.error ?? "Could not load the conversations")
            return r.data
        },
        initialData,
    })
    const { windowDays, capped } = list.data
    const all = list.data.rows.filter((r) => (channel === "playground") === (r.channel === "playground"))
    const totals = channel === "playground" ? list.data.playgroundTotals : list.data.totals
    const rows = all.filter((r) => {
        if (scope === "house" && !r.house) return false
        if (scope === "customer" && r.house) return false
        if (!FOCUS[focus](r)) return false
        return !q || [r.botName, r.workspaceName, r.firstQuestion ?? ""].some((v) => v.toLowerCase().includes(q))
    })
    const answeredPct = totals.replies ? Math.round((totals.answered / totals.replies) * 100) : null
    const toggle = (f: Focus) => setFocus((cur) => (cur === f ? "all" : f))
    const open = (id: string) => { setSelected(id); setSheetOpen(true) }
    const filtered = focus !== "all" || scope !== "all" || channel !== "visitors" || !!q

    return (
        <Page title={CONVERSATIONS_TITLE} description={CONVERSATIONS_DESCRIPTION} icon={<MessagesSquare />}>
            <StatBand
                items={[
                    { key: "all", icon: MessagesSquare, label: channel === "playground" ? "Playground tests" : "Conversations", value: fmtInt(totals.conversations), hint: `last ${windowDays} days`, onClick: () => setFocus("all"), active: focus === "all" },
                    { key: "answered", icon: CircleCheck, label: "Answered", value: answeredPct === null ? "No replies yet" : `${answeredPct}%`, hint: answeredPct === null ? undefined : `of ${fmtInt(totals.replies)} replies` },
                    { key: "notfound", icon: CircleHelp, label: "Not found", value: fmtInt(totals.notFound), hint: "replies", tone: totals.notFound ? ("amber" as const) : undefined, onClick: () => toggle("notfound"), active: focus === "notfound" },
                    { key: "thumbsdown", icon: ThumbsDown, label: "Thumbs down", value: fmtInt(totals.thumbsDown), hint: "replies", tone: totals.thumbsDown ? ("rose" as const) : undefined, onClick: () => toggle("thumbsdown"), active: focus === "thumbsdown" },
                    { key: "contacts", icon: Contact, label: "Contact left", value: fmtInt(totals.contacts), hint: "conversations", onClick: () => toggle("contacts"), active: focus === "contacts" },
                ]}
            />
            <div className="flex min-w-0 items-center gap-2">
                <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search bot, workspace or question" aria-label="Search conversations" className="h-9 min-w-0 flex-1 rounded-xl sm:max-w-xs" />
                <Select value={focus} onValueChange={(v) => setFocus(v as Focus)}>
                    <SelectTrigger size="sm" className="w-[150px] cursor-pointer rounded-xl" aria-label="Show"><SelectValue /></SelectTrigger>
                    <SelectContent emptyMessage="No filters">
                        {(Object.keys(FOCUS_LABEL) as Focus[]).map((f) => <SelectItem key={f} value={f}>{FOCUS_LABEL[f]}</SelectItem>)}
                    </SelectContent>
                </Select>
                <Select value={scope} onValueChange={(v) => setScope(v as Scope)}>
                    <SelectTrigger size="sm" className="hidden w-[140px] cursor-pointer rounded-xl sm:flex" aria-label="Which bots"><SelectValue /></SelectTrigger>
                    <SelectContent emptyMessage="No filters">
                        <SelectItem value="all">All bots</SelectItem>
                        <SelectItem value="house">Demos</SelectItem>
                        <SelectItem value="customer">Customers</SelectItem>
                    </SelectContent>
                </Select>
                <Select value={channel} onValueChange={(v) => setChannel(v as Channel)}>
                    <SelectTrigger size="sm" className="hidden w-[130px] cursor-pointer rounded-xl sm:flex" aria-label="Channel"><SelectValue /></SelectTrigger>
                    <SelectContent emptyMessage="No filters">
                        <SelectItem value="visitors">Visitors</SelectItem>
                        <SelectItem value="playground">Playground</SelectItem>
                    </SelectContent>
                </Select>
                {filtered ? (
                    <Button size="sm" variant="ghost" className="cursor-pointer rounded-xl" onClick={() => { setFocus("all"); setScope("all"); setChannel("visitors"); setSearch("") }}>Clear</Button>
                ) : null}
                <p className="ms-auto hidden shrink-0 text-xs text-neutral-600 tabular-nums md:block dark:text-neutral-400">
                    {fmtInt(rows.length)} shown{capped ? " - newest 1,000" : ""}
                </p>
            </div>
            {rows.length === 0 ? (
                <BoliEmpty
                    kind={all.length ? "search" : "conversations"}
                    framed
                    title={all.length ? "No conversations match" : "No conversations yet"}
                    description={all.length ? "Change the search or the filters." : channel === "playground" ? `Playground tests from the last ${windowDays} days show here.` : `Visitor conversations from the last ${windowDays} days show here. Playground tests sit under Channel > Playground.`}
                />
            ) : (
                <div data-sheet-keep-open="" className="min-w-0">
                    <TableCard minWidth="min-w-[70rem]">
                        <Table scroller="parent">
                            <TableHeader sticky>
                                <TableRow>
                                    <TableHead>First question</TableHead>
                                    <TableHead>Bot</TableHead>
                                    <TableHead>Channel</TableHead>
                                    <TableHead className="text-right">Questions</TableHead>
                                    <TableHead className="text-right">Not found</TableHead>
                                    <TableHead className="text-right">Ratings</TableHead>
                                    <TableHead>Contact</TableHead>
                                    <TableHead className="text-right">Slowest</TableHead>
                                    <TableHead>Last message</TableHead>
                                    <TableHead pin="end"><span className="sr-only">Open</span></TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {rows.map((r) => (
                                    <TableRow key={r.id} data-sheet-keep-open="" className="cursor-pointer" data-state={sheetOpen && selected === r.id ? "selected" : undefined} onClick={() => open(r.id)}>
                                        <TableCell className="max-w-[320px]">
                                            <p className="truncate text-sm text-neutral-900 dark:text-white" title={r.firstQuestion ?? undefined}>{r.firstQuestion ?? <span className="text-neutral-500">No question yet</span>}</p>
                                        </TableCell>
                                        <TableCell className="max-w-[220px]">
                                            <p className="truncate text-sm text-neutral-800 dark:text-neutral-200">{r.botName}</p>
                                            <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">{r.house ? "Demo" : r.workspaceName}</p>
                                        </TableCell>
                                        <TableCell className="whitespace-nowrap text-sm text-neutral-700 dark:text-neutral-300">{JAWAF_CHANNEL_LABELS[r.channel]}</TableCell>
                                        <TableCell className="text-right text-sm tabular-nums">{fmtInt(r.questions)}</TableCell>
                                        <TableCell className={cn("text-right text-sm tabular-nums", r.notFound ? "text-amber-700 dark:text-amber-400" : "text-neutral-500 dark:text-neutral-400")}>{fmtInt(r.notFound)}</TableCell>
                                        <TableCell className="whitespace-nowrap text-right text-sm tabular-nums">
                                            {r.thumbsUp || r.thumbsDown ? (
                                                <span>
                                                    <span className="text-neutral-700 dark:text-neutral-300">{r.thumbsUp} up</span>
                                                    <span className="text-neutral-400"> / </span>
                                                    <span className={r.thumbsDown ? "text-red-700 dark:text-red-400" : "text-neutral-700 dark:text-neutral-300"}>{r.thumbsDown} down</span>
                                                </span>
                                            ) : <span className="text-neutral-500 dark:text-neutral-400">None</span>}
                                        </TableCell>
                                        <TableCell className="text-sm">{r.contactCaptured ? <span className="text-neutral-900 dark:text-white">Left</span> : <span className="text-neutral-500 dark:text-neutral-400">No</span>}</TableCell>
                                        <TableCell className={cn("text-right text-sm tabular-nums", (r.slowestMs ?? 0) > SLOW_MS ? "text-amber-700 dark:text-amber-400" : undefined)}>{secs(r.slowestMs)}</TableCell>
                                        <TableCell className="whitespace-nowrap text-sm text-neutral-600 dark:text-neutral-400">{fmtDate(r.lastAt, true)}</TableCell>
                                        <TableCell pin="end" className="text-right">
                                            <Button size="sm" variant="outline" className="cursor-pointer rounded-xl" data-sheet-keep-open="" onClick={(e) => { e.stopPropagation(); open(r.id) }}>Open</Button>
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    </TableCard>
                </div>
            )}
            <ConversationSheet id={selected} open={sheetOpen && !!selected} onOpenChange={setSheetOpen} onExitComplete={() => setSelected(null)} />
        </Page>
    )
}
