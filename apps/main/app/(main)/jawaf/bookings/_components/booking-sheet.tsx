"use client"

import * as React from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Contact, MessagesSquare, Phone } from "lucide-react"
import { JAWAF_LIVE_BOOKING_STATUSES, type JawafBookingStatus } from "@repo/boli/jawaf"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { ConfirmPopover } from "@repo/ui/components/ui/confirm-popover"
import { DatePicker } from "@repo/ui/components/ui/date-picker"
import { Label } from "@repo/ui/components/ui/label"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { toast } from "@repo/ui/components/ui/toast"
import { moveJawafBooking, setJawafBookingStatus } from "@/actions/jawaf-bookings.action"
import { telHref } from "@/components/jawaf/inbox-bits"
import { unwrap } from "@/components/jawaf/keys"
import { addDays, minutesOf, nepalDate, nepalMinutes, sayDate, sayTime, shortDate } from "@/lib/jawaf/bookings/nepal-time"
import { ROUTES } from "@/lib/navigation"
import { JAWAF_BOOK_AHEAD_DAYS } from "@/schemas/jawaf-bookings"
import type { JawafBookingRow } from "@/types/jawaf-bookings"
import { BOOKING_KEYS, BookingStatusBadge, CREATOR_LABELS } from "./bookings-bits"
import { FreeTimePicker } from "./free-time-picker"

const isLive = (s: JawafBookingStatus) => (JAWAF_LIVE_BOOKING_STATUSES as readonly JawafBookingStatus[]).includes(s)

/** Now, once mounted (null on the server and the first frame, so both render the same). Ticks every minute. */
function useNow(): number | null {
    const [now, setNow] = React.useState<number | null>(null)
    React.useEffect(() => {
        setNow(Date.now())
        const t = setInterval(() => setNow(Date.now()), 60_000)
        return () => clearInterval(t)
    }, [])
    return now
}

/**
 * One booking in the non-modal right sheet (rows carry data-sheet-keep-open, so another row SWAPS it): when, what,
 * who, where it came from (the call link), and only the changes that make sense now - Confirm while held, Done and Did
 * not come once it has started, Move, Cancel (a popover), and Put it back for a closed one.
 */
export function BookingSheet({ botId, booking, open, onOpenChange, onExitComplete, onChanged, canEdit }: {
    botId: string
    booking: JawafBookingRow | null
    open: boolean
    onOpenChange: (open: boolean) => void
    onExitComplete: () => void
    onChanged: (row: JawafBookingRow) => void
    canEdit: boolean
}) {
    const queryClient = useQueryClient()
    const [moving, setMoving] = React.useState(false)
    const id = booking?.id ?? null
    React.useEffect(() => { setMoving(false) }, [id])

    const done = async (row: JawafBookingRow, message: string) => {
        onChanged(row)
        toast.success(message)
        await queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all(botId) })
    }
    const status = useMutation({
        mutationFn: async (p: { from: JawafBookingStatus; to: JawafBookingStatus }) => {
            if (!booking) throw new Error("Nothing to change.")
            return unwrap(await setJawafBookingStatus({ botId, id: booking.id, ...p }), "The booking could not be changed.")
        },
        onSuccess: (row) => done(row, { held: "Held", confirmed: "Confirmed", cancelled: "Cancelled", done: "Marked done", no_show: "Marked did not come" }[row.status]),
        onError: async (e) => {
            toast.error(e instanceof Error ? e.message : "The booking could not be changed.")
            await queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all(botId) })
        },
    })

    return (
        <Sheet open={open} onOpenChange={onOpenChange} onExitComplete={() => { setMoving(false); onExitComplete() }}>
            <SheetContent side="right" className="flex w-full flex-col gap-4 sm:max-w-lg" data-sheet-keep-open="">
                <SheetHeader>
                    <SheetTitle className="truncate">{booking ? booking.name || "No name given" : "Booking"}</SheetTitle>
                    <SheetDescription className="truncate">
                        {booking ? `${booking.service}, ${shortDate(booking.day)} at ${sayTime(minutesOf(booking.time))}` : ""}
                    </SheetDescription>
                </SheetHeader>
                {booking ? (
                    moving ? (
                        <MoveForm botId={botId} booking={booking} onBack={() => setMoving(false)} onMoved={async (row) => { setMoving(false); await done(row, "Moved") }} />
                    ) : (
                        <>
                            <ScrollArea orientation="vertical" className="-mx-6 min-h-0 flex-1">
                                <BookingFacts booking={booking} />
                            </ScrollArea>
                            {canEdit ? (
                                <BookingActions booking={booking} pending={status.isPending ? status.variables?.to ?? null : null} onStatus={(to) => status.mutateAsync({ from: booking.status, to })} onMove={() => setMoving(true)} />
                            ) : (
                                <SheetFooter>
                                    <p className="me-auto text-xs text-neutral-600 dark:text-neutral-400">Ask the workspace owner for "Answer questions" access to change bookings.</p>
                                    <Button type="button" variant="outline" className="cursor-pointer" onClick={() => onOpenChange(false)}>Close</Button>
                                </SheetFooter>
                            )}
                        </>
                    )
                ) : null}
            </SheetContent>
        </Sheet>
    )
}

function BookingFacts({ booking: b }: { booking: JawafBookingRow }) {
    const tel = b.phone ? telHref(b.phone) : null
    const end = nepalMinutes(b.endsAt)
    const facts: [string, React.ReactNode][] = [
        ["Service", b.service],
        ...(b.resource ? [[b.resourceKind === "room" ? "Room" : "Staff", b.resource] as [string, React.ReactNode]] : []),
        ["Phone", b.phone ?? "Not given"],
        ["Booked by", `${CREATOR_LABELS[b.createdBy]}, ${shortDate(nepalDate(b.createdAt))} at ${sayTime(nepalMinutes(b.createdAt))}`],
    ]
    if (b.note) facts.push(["Note", b.note])
    return (
        <div className="flex min-w-0 flex-col gap-5 px-6 pb-2">
            <div className="flex min-w-0 flex-col gap-1.5">
                <p className="text-base font-semibold text-neutral-900 dark:text-white">{sayDate(b.day)}, {sayTime(minutesOf(b.time))}</p>
                <p className="text-sm text-neutral-600 dark:text-neutral-400">Until {sayTime(end)}</p>
                <div className="mt-1"><BookingStatusBadge status={b.status} /></div>
                {b.status === "held" ? (
                    <p className="mt-1 text-sm text-neutral-800 dark:text-neutral-200">
                        Jawaf kept this time and told the caller you would confirm it. Nobody else can take it until you decide.
                    </p>
                ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
                {tel ? (
                    <Button asChild size="sm" variant="outline" className="cursor-pointer gap-1.5">
                        <a href={tel}><Phone className="h-3.5 w-3.5" /> Call</a>
                    </Button>
                ) : null}
                {b.callId ? (
                    <Button asChild size="sm" variant="outline" className="cursor-pointer gap-1.5">
                        <AppLink href={`${ROUTES.jawafConversations}?call=${encodeURIComponent(b.callId)}`}><MessagesSquare className="h-3.5 w-3.5" /> Open the call</AppLink>
                    </Button>
                ) : null}
                {b.contactId ? (
                    <Button asChild size="sm" variant="outline" className="cursor-pointer gap-1.5">
                        <AppLink href={`${ROUTES.jawafContacts}?c=${encodeURIComponent(b.contactId)}`}><Contact className="h-3.5 w-3.5" /> Contact</AppLink>
                    </Button>
                ) : null}
            </div>
            <dl className="flex min-w-0 flex-col divide-y divide-neutral-200 rounded-2xl border border-neutral-200 px-4 dark:divide-neutral-800 dark:border-neutral-800">
                {facts.map(([label, value]) => (
                    <div key={label} className="grid min-w-0 grid-cols-[7rem_minmax(0,1fr)] gap-3 py-2 text-sm">
                        <dt className="truncate text-xs leading-5 text-neutral-600 dark:text-neutral-400">{label}</dt>
                        <dd className="min-w-0 break-words text-neutral-900 dark:text-neutral-100">{value}</dd>
                    </div>
                ))}
            </dl>
        </div>
    )
}

function BookingActions({ booking: b, pending, onStatus, onMove }: {
    booking: JawafBookingRow
    pending: JawafBookingStatus | null
    onStatus: (to: JawafBookingStatus) => Promise<unknown>
    onMove: () => void
}) {
    const now = useNow()
    const started = now !== null && Date.parse(b.startsAt) <= now
    const busy = pending !== null
    const press = (to: JawafBookingStatus, label: string, main = false) => (
        <Button type="button" variant={main ? "default" : "outline"} disabled={busy} className="cursor-pointer gap-1.5" onClick={() => { void onStatus(to).catch(() => undefined) }}>
            {pending === to ? <InlineLoader size={14} label="Saving" /> : null}
            {label}
        </Button>
    )

    if (!isLive(b.status)) {
        if (b.status === "cancelled") return started ? null : <SheetFooter>{press("confirmed", "Put it back")}</SheetFooter>
        return <SheetFooter>{b.status === "done" ? press("no_show", "Did not come") : press("done", "Done")}{started ? null : press("confirmed", "Put it back")}</SheetFooter>
    }
    const held = b.status === "held"
    return (
        <SheetFooter className="flex-wrap">
            <ConfirmPopover
                title={held ? "Say no to this time?" : "Cancel this booking?"}
                description="The time becomes free for others. Nobody is told: call them yourself."
                confirmLabel={held ? "Say no" : "Cancel booking"}
                cancelLabel="Keep it"
                side="top"
                align="start"
                onConfirm={async () => { await onStatus("cancelled") }}
            >
                <Button type="button" variant="outline" disabled={busy} className="cursor-pointer sm:me-auto">{held ? "Say no" : "Cancel booking"}</Button>
            </ConfirmPopover>
            <Button type="button" variant="outline" disabled={busy} className="cursor-pointer" onClick={onMove}>Move</Button>
            {started ? <>{press("no_show", "Did not come")}{press("done", "Done", !held)}</> : null}
            {held ? press("confirmed", "Confirm", true) : null}
        </SheetFooter>
    )
}

function MoveForm({ botId, booking: b, onBack, onMoved }: { botId: string; booking: JawafBookingRow; onBack: () => void; onMoved: (row: JawafBookingRow) => Promise<void> }) {
    const today = nepalDate(Date.now())
    const [day, setDay] = React.useState(b.day < today ? today : b.day)
    const [time, setTime] = React.useState(b.day < today ? "" : b.time)
    const move = useMutation({
        mutationFn: async () => unwrap(await moveJawafBooking({ botId, id: b.id, day, time }), "The booking could not be moved."),
        onSuccess: onMoved,
        onError: (e) => toast.error(e instanceof Error ? e.message : "The booking could not be moved."),
    })
    const same = day === b.day && time === b.time
    return (
        <form className="flex min-h-0 flex-1 flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (!move.isPending && time && !same) move.mutate() }}>
            <ScrollArea orientation="vertical" className="-mx-6 min-h-0 flex-1">
                <div className="flex min-w-0 flex-col gap-4 px-6 pb-2">
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">
                        Now on {sayDate(b.day)} at {sayTime(minutesOf(b.time))}{b.resource ? ` with ${b.resource}` : ""}. It stays there until you save. They are not told, so call them first.
                    </p>
                    <div className="grid min-w-0 gap-1.5">
                        <Label htmlFor="move-day">Day</Label>
                        <DatePicker id="move-day" value={day} minDate={today} maxDate={addDays(today, JAWAF_BOOK_AHEAD_DAYS)} onChange={(d) => { setDay(d); setTime("") }} />
                    </div>
                    <FreeTimePicker botId={botId} serviceId={b.serviceId} day={day} value={time} onChange={(t) => setTime(t)} movingId={b.id} />
                </div>
            </ScrollArea>
            <SheetFooter>
                <Button type="button" variant="outline" className="cursor-pointer" disabled={move.isPending} onClick={onBack}>Back</Button>
                <Button type="submit" className="cursor-pointer gap-1.5" disabled={move.isPending || !time || same}>
                    {move.isPending ? <InlineLoader size={14} label="Saving" /> : null}
                    Move booking
                </Button>
            </SheetFooter>
        </form>
    )
}
