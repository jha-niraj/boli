"use client"

import * as React from "react"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { CalendarCheck, CalendarDays, CalendarRange, Hourglass, Plus } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { TableSkeletonRows, skeletonRowCount, type TableSkeletonColumn } from "@repo/ui/components/skeleton-kit"
import { Button } from "@repo/ui/components/ui/button"
import { Page } from "@repo/ui/components/ui/page"
import { StatBand } from "@repo/ui/components/ui/stat-band"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/components/ui/table"
import { getJawafBookings } from "@/actions/jawaf-bookings.action"
import { BoliEmpty } from "@/components/empty/boli-empty"
import { InboxTable } from "@/components/jawaf/inbox-bits"
import { JAWAF_CARD, unwrap } from "@/components/jawaf/keys"
import { minutesOf, sayTime, shortDate } from "@/lib/jawaf/bookings/nepal-time"
import { ROUTES } from "@/lib/navigation"
import type { JawafBookingRow, JawafBookingsData, JawafBookingsTab } from "@/types/jawaf-bookings"
import { AddBookingSheet } from "./add-booking-sheet"
import { BookingSheet } from "./booking-sheet"
import { BOOKING_KEYS, BOOKINGS_COPY, BOOKINGS_TABS, BookingStatusBadge, CREATOR_LABELS } from "./bookings-bits"

const fmtInt = (n: number) => n.toLocaleString("en-US")
/** Seven columns and the pinned Open column, as the real rows. */
const SKELETON_COLS: TableSkeletonColumn[] = [...Array.from({ length: 7 }, () => ({})), { pin: "end" }]

const EMPTY: Record<JawafBookingsTab, string> = {
    today: "Nothing is booked for today.",
    tomorrow: "Nothing is booked for tomorrow.",
    week: "Nothing is booked in the next 7 days.",
    upcoming: "No bookings are coming up.",
}

/**
 * Jawaf > Bookings for the selected bot: the band (today, held waiting for a yes, this week), tabs Today / Tomorrow /
 * This week / All upcoming kept in `?tab=` with replaceState (a new tab reads through a URL-keyed query; its rows
 * shimmer while it lands), the bounded table, a row opens the booking in the right sheet (swaps on another row), and
 * Add booking. Times are Nepal time, drawn from the server's day and time strings (no browser locale).
 */
export function BookingsView({ botId, initialData, openRow, canEdit }: { botId: string; initialData: JawafBookingsData; openRow: JawafBookingRow | null; canEdit: boolean }) {
    const [tab, setTab] = React.useState<JawafBookingsTab>(initialData.tab)
    const [selected, setSelected] = React.useState<JawafBookingRow | null>(openRow)
    const [sheetOpen, setSheetOpen] = React.useState(!!openRow)
    const [addOpen, setAddOpen] = React.useState(false)

    const query = useQuery({
        queryKey: BOOKING_KEYS.list(botId, tab),
        queryFn: async () => unwrap(await getJawafBookings({ botId, tab }), "The bookings could not be read."),
        initialData: tab === initialData.tab ? initialData : undefined,
        placeholderData: keepPreviousData,
    })
    const data = query.data ?? initialData
    const loadingRows = query.isPlaceholderData
    const rows = data.rows

    React.useEffect(() => {
        const url = new URL(globalThis.location.href)
        url.searchParams.set("tab", tab)
        url.searchParams.delete("b")
        globalThis.history.replaceState(globalThis.history.state, "", url.toString())
    }, [tab])

    // A newer copy of the open booking (after a refetch) replaces the one on screen.
    React.useEffect(() => {
        setSelected((cur) => (cur ? rows.find((r) => r.id === cur.id) ?? cur : cur))
    }, [rows])

    const open = (row: JawafBookingRow) => { setSelected(row); setSheetOpen(true) }
    const s = data.stats
    const noServices = data.services.length === 0

    return (
        <Page
            title={BOOKINGS_COPY.title}
            description={BOOKINGS_COPY.description}
            tabs={BOOKINGS_TABS}
            tab={tab}
            onTabChange={(v) => setTab(v as JawafBookingsTab)}
            actions={canEdit ? [{
                key: "add",
                label: "Add booking",
                icon: <Plus className="h-3.5 w-3.5" />,
                primary: true,
                keepSheetOpen: false,
                onClick: () => { setSheetOpen(false); setAddOpen(true) },
                disabled: noServices,
                title: noServices ? "Add a service in Settings > Bookings first" : "Book a free time for someone",
            }] : undefined}
        >
            <StatBand
                items={[
                    { key: "today", icon: CalendarCheck, label: "Today", value: fmtInt(s.today), hint: "booked", onClick: () => setTab("today"), active: tab === "today" },
                    { key: "held", icon: Hourglass, label: "Waiting for you", value: fmtInt(s.held), hint: "held, not confirmed", tone: s.held ? "amber" : undefined, onClick: () => setTab("upcoming"), active: tab === "upcoming" },
                    { key: "week", icon: CalendarRange, label: "This week", value: fmtInt(s.week), hint: "next 7 days", onClick: () => setTab("week"), active: tab === "week" },
                ]}
            />
            {noServices ? (
                <p className="text-sm text-neutral-700 dark:text-neutral-300">
                    No services yet, so nothing can be booked.{" "}
                    <AppLink href={`${ROUTES.jawafSettings}?tab=bookings`} className="text-boli-sky-ink underline-offset-4 hover:underline">Add them in Settings</AppLink>
                </p>
            ) : null}
            {rows.length === 0 && !loadingRows ? (
                <div className={JAWAF_CARD}>
                    <BoliEmpty
                        kind="conversations"
                        title={EMPTY[tab]}
                        description="Times callers book with Jawaf, and times your team adds, show here. Held ones wait for your yes."
                        action={canEdit && !noServices ? (
                            <Button size="sm" variant="outline" className="cursor-pointer gap-1.5" onClick={() => setAddOpen(true)}>
                                <CalendarDays className="h-3.5 w-3.5" /> Add booking
                            </Button>
                        ) : undefined}
                    />
                </div>
            ) : (
                <InboxTable minWidth="min-w-[60rem]">
                    <Table scroller="parent">
                        <TableHeader sticky>
                            <TableRow>
                                <TableHead>When</TableHead>
                                <TableHead>Service</TableHead>
                                <TableHead>Staff or room</TableHead>
                                <TableHead>Name</TableHead>
                                <TableHead>Phone</TableHead>
                                <TableHead>Status</TableHead>
                                <TableHead>From</TableHead>
                                <TableHead pin="end"><span className="sr-only">Open</span></TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {loadingRows ? (
                                <TableSkeletonRows rows={skeletonRowCount(rows.length)} columns={SKELETON_COLS} />
                            ) : rows.map((r) => (
                                <TableRow key={r.id} data-sheet-keep-open="" className="cursor-pointer" data-state={sheetOpen && selected?.id === r.id ? "selected" : undefined} onClick={() => open(r)}>
                                    <TableCell className="whitespace-nowrap text-sm tabular-nums text-neutral-900 dark:text-white">
                                        {tab === "today" || tab === "tomorrow" ? "" : `${shortDate(r.day)}, `}{sayTime(minutesOf(r.time))}
                                    </TableCell>
                                    <TableCell className="max-w-[200px]"><p className="truncate text-sm text-neutral-800 dark:text-neutral-200">{r.service}</p></TableCell>
                                    <TableCell className="max-w-[160px]"><p className="truncate text-sm text-neutral-700 dark:text-neutral-300">{r.resource ?? "-"}</p></TableCell>
                                    <TableCell className="max-w-[200px]"><p className="truncate text-sm text-neutral-900 dark:text-white">{r.name || <span className="text-neutral-500">No name</span>}</p></TableCell>
                                    <TableCell className="whitespace-nowrap text-sm tabular-nums text-neutral-800 dark:text-neutral-200">{r.phone ?? "-"}</TableCell>
                                    <TableCell><BookingStatusBadge status={r.status} /></TableCell>
                                    <TableCell className="whitespace-nowrap text-sm text-neutral-600 dark:text-neutral-400">{CREATOR_LABELS[r.createdBy]}</TableCell>
                                    <TableCell pin="end" className="text-right">
                                        <Button size="sm" variant="outline" className="cursor-pointer" data-sheet-keep-open="" onClick={(e) => { e.stopPropagation(); open(r) }}>Open</Button>
                                    </TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </InboxTable>
            )}
            {data.capped ? <p className="text-xs text-neutral-600 dark:text-neutral-400">Showing the first 500. Pick a shorter range to see the rest.</p> : null}
            <BookingSheet
                botId={botId}
                booking={selected}
                open={sheetOpen && !!selected}
                onOpenChange={setSheetOpen}
                onExitComplete={() => setSelected(null)}
                onChanged={setSelected}
                canEdit={canEdit}
            />
            <AddBookingSheet
                botId={botId}
                services={data.services}
                today={data.today}
                open={addOpen}
                onOpenChange={setAddOpen}
                onAdded={(row) => { setSelected(row); setSheetOpen(true) }}
            />
        </Page>
    )
}
