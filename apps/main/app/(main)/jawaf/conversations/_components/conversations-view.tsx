"use client"

import * as React from "react"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { CircleCheck, CircleHelp, Contact, MessagesSquare, PhoneCall, Search, ThumbsDown } from "lucide-react"
import { JAWAF_CHANNEL_LABELS, JAWAF_CHANNELS, type JawafChannel } from "@repo/boli/jawaf"
import { Button } from "@repo/ui/components/ui/button"
import { Input } from "@repo/ui/components/ui/input"
import { Page } from "@repo/ui/components/ui/page"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { StatBand } from "@repo/ui/components/ui/stat-band"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/components/ui/table"
import { useDebounce } from "@repo/ui/hooks/use-debounce"
import { cn } from "@repo/ui/lib/utils"
import { refreshPendingJawafCalls } from "@/actions/jawaf-call.action"
import { getJawafConversations } from "@/actions/jawaf/inbox.action"
import { BoliEmpty } from "@/components/empty/boli-empty"
import { InboxTable, INBOX_KEYS, stripCitations } from "@/components/jawaf/inbox-bits"
import { JAWAF_CARD, unwrap } from "@/components/jawaf/keys"
import { QaSheet, type QaTarget } from "@/components/jawaf/qa-sheet"
import { StateBadge } from "@/components/jawaf/state-badge"
import type { JawafCan } from "@/lib/jawaf/current-bot"
import { formatDateTime } from "@/lib/platform-display"
import type { JawafConversationRow, JawafConversationsData, JawafTranscriptMessage } from "@/types/jawaf-inbox"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"
import type { JawafCallSuggestion } from "@/types/jawaf-call"
import { CALL_KEYS, callerLabel, formatCallLength } from "./call-section"
import { ConversationSheet } from "./conversation-sheet"

/** What to show. "attention" = a reply not found or thumbed down, not yet marked handled. */
type Show = "all" | "attention" | "handled" | "notfound" | "thumbsdown" | "contacts"
const SHOW_LABEL: Record<Show, string> = {
    all: "Everything",
    attention: "Needs attention",
    handled: "Handled",
    notfound: "Not found",
    thumbsdown: "Thumbs down",
    contacts: "Contact left",
}
const needsAttention = (r: JawafConversationRow) => !r.handledAt && (r.notFound > 0 || r.thumbsDown > 0)
const SHOW: Record<Show, (r: JawafConversationRow) => boolean> = {
    all: () => true,
    attention: needsAttention,
    handled: (r) => !!r.handledAt,
    notfound: (r) => r.notFound > 0,
    thumbsdown: (r) => r.thumbsDown > 0,
    contacts: (r) => r.contactCaptured,
}

/** Visitors = every public channel (the default); Playground = your own tests, off by default. */
type ChannelFilter = "visitors" | JawafChannel
const inChannel = (f: ChannelFilter, c: JawafChannel) => (f === "visitors" ? c !== "playground" : c === f)

const fmtInt = (n: number) => n.toLocaleString("en-US")

/**
 * Jawaf > Conversations for the selected bot, last 30 days: the band (its cells filter), search, Show and Channel
 * filters, the bounded table; a row opens the transcript in the right sheet (swaps on another row), with Mark handled
 * and "Fix this answer" (the Q&A sheet the playground uses).
 */
export function ConversationsView({ botId, initialData, openId, openCallId, can }: {
    botId: string
    initialData: JawafConversationsData
    openId: string | null
    /** `?call=<id>` for a call not saved yet when the page rendered: opened once the refresh saves it. */
    openCallId: string | null
    can: JawafCan
}) {
    const copy = JAWAF_PAGES.conversations
    const [show, setShow] = React.useState<Show>("all")
    const [channel, setChannel] = React.useState<ChannelFilter>("visitors")
    const [search, setSearch] = React.useState("")
    const q = useDebounce(search.trim().toLowerCase(), 200)
    const [selected, setSelected] = React.useState<string | null>(openId)
    const [sheetOpen, setSheetOpen] = React.useState(!!openId)
    const [qaTarget, setQaTarget] = React.useState<QaTarget | null>(null)
    const [qaOpen, setQaOpen] = React.useState(false)
    /** The call an "Add to knowledge" came from, so its "Added" marks are read again when the Q&A sheet closes. */
    const [qaCallId, setQaCallId] = React.useState<string | null>(null)
    const [pendingCallId, setPendingCallId] = React.useState<string | null>(openId ? null : openCallId)
    const queryClient = useQueryClient()

    const list = useQuery({
        queryKey: INBOX_KEYS.conversations(botId),
        queryFn: async () => unwrap(await getJawafConversations(botId), "The conversations could not be read."),
        initialData,
    })

    // Calls Sarvam had not written down in time are fetched now (a write, once per open; the list is read again after).
    const refreshed = React.useRef(false)
    React.useEffect(() => {
        if (refreshed.current) return
        refreshed.current = true
        refreshPendingJawafCalls(botId).then((r) => {
            if (r.success && (r.data.saved > 0 || r.data.reviewing > 0)) {
                queryClient.invalidateQueries({ queryKey: INBOX_KEYS.conversations(botId) }).catch(() => undefined)
            }
        }).catch(() => undefined)
    }, [botId, queryClient])

    // `?call=` named a call that is in the list now: open it.
    React.useEffect(() => {
        if (!pendingCallId) return
        const row = list.data.rows.find((r) => r.call?.id === pendingCallId)
        if (!row) return
        setPendingCallId(null)
        setSelected(row.id)
        setSheetOpen(true)
    }, [pendingCallId, list.data.rows])
    const { windowDays, capped } = list.data
    const all = list.data.rows.filter((r) => inChannel(channel, r.channel))
    const totals = list.data.totals.filter((t) => inChannel(channel, t.channel)).reduce(
        (a, t) => ({
            conversations: a.conversations + t.conversations, replies: a.replies + t.replies, answered: a.answered + t.answered,
            notFound: a.notFound + t.notFound, thumbsDown: a.thumbsDown + t.thumbsDown, contacts: a.contacts + t.contacts,
        }),
        { conversations: 0, replies: 0, answered: 0, notFound: 0, thumbsDown: 0, contacts: 0 },
    )
    const rows = all.filter((r) => SHOW[show](r) && (!q || [r.firstQuestion ?? "", r.visitorName ?? "", r.call ? callerLabel(r.call) : ""].some((v) => v.toLowerCase().includes(q))))
    const answeredPct = totals.replies ? Math.round((totals.answered / totals.replies) * 100) : null
    const toggle = (s: Show) => setShow((cur) => (cur === s ? "all" : s))
    const open = (id: string) => { setQaOpen(false); setSelected(id); setSheetOpen(true) }
    const filtered = show !== "all" || channel !== "visitors" || !!q
    const selectedRow = list.data.rows.find((r) => r.id === selected) ?? null

    const fix = (question: string, reply: JawafTranscriptMessage) => {
        setSheetOpen(false)
        setQaTarget({ mode: "fix", question, answer: reply.status === "answered" ? stripCitations(reply.text) : "", messageId: reply.id })
        setQaOpen(true)
    }
    const addKnowledge = (s: JawafCallSuggestion) => {
        setQaCallId(selectedRow?.call?.id ?? null)
        setSheetOpen(false)
        setQaTarget({ mode: "fix", question: s.question, answer: "", messageId: s.messageId })
        setQaOpen(true)
    }
    const callMinutes = Math.round(list.data.calls.seconds / 60)

    return (
        <Page title={copy.title} description={copy.description}>
            <StatBand
                items={[
                    { key: "all", icon: MessagesSquare, label: channel === "playground" ? "Playground tests" : "Conversations", value: fmtInt(totals.conversations), hint: `last ${windowDays} days`, onClick: () => setShow("all"), active: show === "all" },
                    { key: "answered", icon: CircleCheck, label: "Answered", value: answeredPct === null ? "No replies yet" : `${answeredPct}%`, hint: answeredPct === null ? undefined : `of ${fmtInt(totals.replies)} replies` },
                    { key: "notfound", icon: CircleHelp, label: "Not found", value: fmtInt(totals.notFound), hint: "replies", tone: totals.notFound ? ("amber" as const) : undefined, onClick: () => toggle("notfound"), active: show === "notfound" },
                    { key: "thumbsdown", icon: ThumbsDown, label: "Thumbs down", value: fmtInt(totals.thumbsDown), hint: "replies", tone: totals.thumbsDown ? ("rose" as const) : undefined, onClick: () => toggle("thumbsdown"), active: show === "thumbsdown" },
                    { key: "contacts", icon: Contact, label: "Contacts left", value: fmtInt(totals.contacts), hint: "conversations", onClick: () => toggle("contacts"), active: show === "contacts" },
                    {
                        key: "calls", icon: PhoneCall, label: "Calls", value: fmtInt(list.data.calls.calls),
                        hint: `${fmtInt(callMinutes)} min, last ${windowDays} days`,
                        onClick: () => setChannel((c) => (c === "call" ? "visitors" : "call")), active: channel === "call",
                    },
                ]}
            />
            <div className="flex min-w-0 items-center gap-2">
                <div className="relative min-w-0 flex-1 sm:max-w-xs">
                    <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                    <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search questions or names" aria-label="Search conversations" className="h-9 pl-8 text-sm" />
                </div>
                <Select value={show} onValueChange={(v) => setShow(v as Show)}>
                    <SelectTrigger size="sm" className="w-[150px] shrink-0 cursor-pointer" aria-label="Show"><SelectValue /></SelectTrigger>
                    <SelectContent emptyMessage="No filters">
                        {(Object.keys(SHOW_LABEL) as Show[]).map((s) => <SelectItem key={s} value={s}>{SHOW_LABEL[s]}</SelectItem>)}
                    </SelectContent>
                </Select>
                <Select value={channel} onValueChange={(v) => setChannel(v as ChannelFilter)}>
                    <SelectTrigger size="sm" className="hidden w-[150px] shrink-0 cursor-pointer sm:flex" aria-label="Channel"><SelectValue /></SelectTrigger>
                    <SelectContent emptyMessage="No channels">
                        <SelectItem value="visitors">All visitors</SelectItem>
                        {JAWAF_CHANNELS.map((c) => <SelectItem key={c} value={c}>{c === "playground" ? "Playground tests" : JAWAF_CHANNEL_LABELS[c]}</SelectItem>)}
                    </SelectContent>
                </Select>
                {filtered ? (
                    <Button size="sm" variant="ghost" className="hidden shrink-0 cursor-pointer sm:inline-flex" onClick={() => { setShow("all"); setChannel("visitors"); setSearch("") }}>Clear</Button>
                ) : null}
                <p className="ms-auto hidden shrink-0 text-xs text-neutral-600 tabular-nums md:block dark:text-neutral-400">
                    {fmtInt(rows.length)} shown{capped ? " - the newest 1,000" : ""}
                </p>
            </div>
            {rows.length === 0 ? (
                <div className={JAWAF_CARD}>
                    <BoliEmpty
                        kind={all.length ? "search" : "conversations"}
                        title={all.length ? "No conversations match" : "No conversations yet"}
                        description={all.length
                            ? "Change the search or the filters."
                            : channel === "playground"
                                ? `Your Playground tests from the last ${windowDays} days show here.`
                                : `Conversations visitors had in the last ${windowDays} days show here. Your own tests are under Channel > Playground tests.`}
                    />
                </div>
            ) : (
                <InboxTable minWidth="min-w-[62rem]">
                    <Table scroller="parent">
                        <TableHeader sticky>
                            <TableRow>
                                <TableHead>First question</TableHead>
                                <TableHead>Visitor</TableHead>
                                <TableHead>Channel</TableHead>
                                <TableHead className="text-right">Questions</TableHead>
                                <TableHead className="text-right">Not found</TableHead>
                                <TableHead className="text-right">Ratings</TableHead>
                                <TableHead>State</TableHead>
                                <TableHead>Last message</TableHead>
                                <TableHead pin="end"><span className="sr-only">Open</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {rows.map((r) => (
                                <TableRow key={r.id} data-sheet-keep-open="" className="cursor-pointer" data-state={sheetOpen && selected === r.id ? "selected" : undefined} onClick={() => open(r.id)}>
                                    <TableCell className="max-w-[320px]">
                                        <p className="truncate text-sm text-neutral-900 dark:text-white" title={r.firstQuestion ?? undefined}>
                                            {r.firstQuestion ?? <span className="text-neutral-500">No question yet</span>}
                                        </p>
                                    </TableCell>
                                    <TableCell className="max-w-[180px]">
                                        <p className="truncate text-sm text-neutral-800 dark:text-neutral-200">
                                            {r.call ? callerLabel(r.call) : r.visitorName ?? <span className="text-neutral-500 dark:text-neutral-400">{r.contactCaptured ? "Left details" : "Anonymous"}</span>}
                                        </p>
                                    </TableCell>
                                    <TableCell className="whitespace-nowrap text-sm text-neutral-700 tabular-nums dark:text-neutral-300">
                                        {r.call ? `${JAWAF_CHANNEL_LABELS.call}, ${formatCallLength(r.call.seconds)}` : JAWAF_CHANNEL_LABELS[r.channel]}
                                    </TableCell>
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
                                    <TableCell>
                                        {r.call?.status === "failed" ? <StateBadge dot="red">Call failed</StateBadge> : r.handledAt ? <StateBadge dot="neutral">Handled</StateBadge> : needsAttention(r) ? <StateBadge dot="amber">Needs attention</StateBadge> : <span className="text-sm text-neutral-500 dark:text-neutral-400">-</span>}
                                    </TableCell>
                                    <TableCell className="whitespace-nowrap text-sm text-neutral-600 dark:text-neutral-400">{formatDateTime(r.lastAt)}</TableCell>
                                    <TableCell pin="end" className="text-right">
                                        <Button size="sm" variant="outline" className="cursor-pointer" data-sheet-keep-open="" onClick={(e) => { e.stopPropagation(); open(r.id) }}>Open</Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </InboxTable>
            )}
            <ConversationSheet
                botId={botId}
                id={selected}
                callId={selectedRow?.call?.id ?? null}
                title={selectedRow ? (selectedRow.call ? callerLabel(selectedRow.call) : (selectedRow.visitorName ?? selectedRow.firstQuestion)) : null}
                open={sheetOpen && !!selected}
                onOpenChange={setSheetOpen}
                onExitComplete={() => setSelected(null)}
                canAnswer={can.answer}
                onFix={fix}
                onAddKnowledge={addKnowledge}
            />
            <QaSheet
                botId={botId}
                target={qaTarget}
                open={qaOpen}
                onOpenChange={setQaOpen}
                onExitComplete={() => {
                    setQaTarget(null)
                    // A call's "Added" marks read the Q&A just saved.
                    if (qaCallId) queryClient.invalidateQueries({ queryKey: CALL_KEYS.call(botId, qaCallId) }).catch(() => undefined)
                    setQaCallId(null)
                }}
                canEdit={can.answer}
            />
        </Page>
    )
}
