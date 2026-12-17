"use client"

import * as React from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { Button } from "@repo/ui/components/ui/button"
import { DatePicker } from "@repo/ui/components/ui/date-picker"
import { Input } from "@repo/ui/components/ui/input"
import { Label } from "@repo/ui/components/ui/label"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { Textarea } from "@repo/ui/components/ui/textarea"
import { toast } from "@repo/ui/components/ui/toast"
import { addJawafBooking } from "@/actions/jawaf-bookings.action"
import { unwrap } from "@/components/jawaf/keys"
import { addDays, minutesOf, sayDate, sayTime } from "@/lib/jawaf/bookings/nepal-time"
import { JAWAF_BOOK_AHEAD_DAYS, JAWAF_BOOKING_NAME_MAX, JAWAF_BOOKING_NOTE_MAX } from "@/schemas/jawaf-bookings"
import type { JawafBookingRow, JawafBookingServiceOption } from "@/types/jawaf-bookings"
import { BOOKING_KEYS } from "./bookings-bits"
import { FreeTimePicker } from "./free-time-picker"

/**
 * "Add booking": service, day, one of the really free times, name, mobile and a note. Saved as Confirmed (staff book
 * directly). The button is off while saving and the server returns the first booking for a repeated press, so two
 * presses never make two bookings. The form clears in onExitComplete.
 */
export function AddBookingSheet({ botId, services, today, open, onOpenChange, onAdded }: {
    botId: string
    services: JawafBookingServiceOption[]
    today: string
    open: boolean
    onOpenChange: (open: boolean) => void
    onAdded: (row: JawafBookingRow) => void
}) {
    const queryClient = useQueryClient()
    const first = services.length === 1 ? services[0]?.id ?? "" : ""
    const [serviceId, setServiceId] = React.useState(first)
    const [day, setDay] = React.useState(today)
    const [time, setTime] = React.useState("")
    const [name, setName] = React.useState("")
    const [phone, setPhone] = React.useState("")
    const [note, setNote] = React.useState("")
    const reset = () => { setServiceId(first); setDay(today); setTime(""); setName(""); setPhone(""); setNote("") }

    const add = useMutation({
        mutationFn: async () => unwrap(await addJawafBooking({ botId, serviceId, day, time, name, phone, note }), "The booking could not be saved."),
        onSuccess: async (row) => {
            toast.success("Booked", { description: `${row.name}, ${sayDate(row.day)} at ${sayTime(minutesOf(row.time))}` })
            onOpenChange(false)
            onAdded(row)
            await queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.all(botId) })
        },
        onError: async (e) => {
            toast.error(e instanceof Error ? e.message : "The booking could not be saved.")
            // The free times changed under us: show the new ones.
            await queryClient.invalidateQueries({ queryKey: BOOKING_KEYS.free(botId, serviceId, day, "") })
            setTime("")
        },
    })
    const canSave = !!serviceId && !!day && !!time && name.trim().length > 0 && phone.trim().length > 0

    return (
        <Sheet open={open} onOpenChange={onOpenChange} onExitComplete={reset}>
            <SheetContent side="right" className="flex w-full flex-col gap-4 sm:max-w-lg" onOpenAutoFocus={(e) => e.preventDefault()}>
                <SheetHeader>
                    <SheetTitle>Add booking</SheetTitle>
                    <SheetDescription>Only times that are really free are shown.</SheetDescription>
                </SheetHeader>
                <form className="flex min-h-0 flex-1 flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (canSave && !add.isPending) add.mutate() }}>
                    <ScrollArea orientation="vertical" className="-mx-6 min-h-0 flex-1">
                        <div className="flex min-w-0 flex-col gap-4 px-6 pb-2">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid min-w-0 gap-1.5">
                                    <Label htmlFor="booking-service">Service</Label>
                                    <Select value={serviceId} onValueChange={(v) => { setServiceId(v); setTime("") }}>
                                        <SelectTrigger id="booking-service" className="h-9 w-full cursor-pointer"><SelectValue placeholder="Pick a service" /></SelectTrigger>
                                        <SelectContent emptyMessage="No services yet - add them in Settings > Bookings">
                                            {services.map((s) => <SelectItem key={s.id} value={s.id}>{s.name} ({s.minutes} min)</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div className="grid min-w-0 gap-1.5">
                                    <Label htmlFor="booking-day">Day</Label>
                                    <DatePicker id="booking-day" value={day} minDate={today} maxDate={addDays(today, JAWAF_BOOK_AHEAD_DAYS)} onChange={(d) => { setDay(d); setTime("") }} />
                                </div>
                            </div>
                            <FreeTimePicker botId={botId} serviceId={serviceId} day={day} value={time} onChange={(t) => setTime(t)} />
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid min-w-0 gap-1.5">
                                    <Label htmlFor="booking-name">Name</Label>
                                    <Input id="booking-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={JAWAF_BOOKING_NAME_MAX} autoComplete="off" className="h-9 text-sm" />
                                </div>
                                <div className="grid min-w-0 gap-1.5">
                                    <Label htmlFor="booking-phone">Mobile</Label>
                                    <Input id="booking-phone" value={phone} onChange={(e) => setPhone(e.target.value)} inputMode="tel" placeholder="98XXXXXXXX" maxLength={40} autoComplete="off" className="h-9 text-sm tabular-nums" />
                                </div>
                            </div>
                            <div className="grid min-w-0 gap-1.5">
                                <Label htmlFor="booking-note">Note</Label>
                                <Textarea id="booking-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={JAWAF_BOOKING_NOTE_MAX} placeholder="Only your team sees this." className="min-h-20 text-sm field-sizing-content" />
                            </div>
                        </div>
                    </ScrollArea>
                    <SheetFooter>
                        <Button type="button" variant="outline" className="cursor-pointer" disabled={add.isPending} onClick={() => onOpenChange(false)}>Cancel</Button>
                        <Button type="submit" className="cursor-pointer gap-1.5" disabled={!canSave || add.isPending}>
                            {add.isPending ? <InlineLoader size={14} label="Saving" /> : null}
                            Save booking
                        </Button>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    )
}
