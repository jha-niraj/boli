"use client"

import * as React from "react"
import { Button } from "@repo/ui/components/ui/button"
import { Checkbox } from "@repo/ui/components/ui/checkbox"
import { ConfirmPopover } from "@repo/ui/components/ui/confirm-popover"
import { DatePicker } from "@repo/ui/components/ui/date-picker"
import { Input } from "@repo/ui/components/ui/input"
import { Label } from "@repo/ui/components/ui/label"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { Switch } from "@repo/ui/components/ui/switch"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { JAWAF_RESOURCE_KIND_LABELS, JAWAF_RESOURCE_KINDS, type JawafResourceKind } from "@repo/boli/jawaf"
import {
    JAWAF_CLOSURE_REASON_MAX, JAWAF_SERVICE_AT_ONCE_MAX, JAWAF_SERVICE_MINUTES_MAX, JAWAF_SERVICE_PRICE_MAX_MINOR, type JawafClosureInput,
    type JawafResourceInput, type JawafServiceInput,
} from "@/schemas/jawaf-booking-setup"
import type { JawafHoursDay, JawafResourceRow, JawafServiceRow } from "@/types/jawaf-settings"
import { WeekHoursEditor, weekProblem } from "./week-hours-editor"

/** One labelled field. */
function Field({ id, label, hint, children }: { id?: string; label: string; hint?: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col gap-1.5">
            <Label htmlFor={id}>{label}</Label>
            {children}
            {hint ? <p className="text-xs text-neutral-600 dark:text-neutral-400">{hint}</p> : null}
        </div>
    )
}

/** The sheet frame every booking editor shares: the form wraps the scroller and the footer, so Save never scrolls away. */
function EditorSheet({ open, onOpenChange, onExitComplete, title, description, onSubmit, footer, children }: {
    open: boolean
    onOpenChange: (o: boolean) => void
    onExitComplete: () => void
    title: string
    description: string
    onSubmit: () => void
    footer: React.ReactNode
    children: React.ReactNode
}) {
    return (
        <Sheet open={open} onOpenChange={onOpenChange} onExitComplete={onExitComplete}>
            <SheetContent side="right" className="flex w-full flex-col gap-4 sm:max-w-lg">
                <SheetHeader>
                    <SheetTitle>{title}</SheetTitle>
                    <SheetDescription>{description}</SheetDescription>
                </SheetHeader>
                <form className="flex min-h-0 flex-1 flex-col gap-4" onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
                    <ScrollArea orientation="vertical" className="-mx-6 min-h-0 flex-1">
                        <div className="flex flex-col gap-4 px-6 pb-2">{children}</div>
                    </ScrollArea>
                    {footer}
                </form>
            </SheetContent>
        </Sheet>
    )
}

const digits = (v: string) => v.replace(/[^\d]/g, "")
const PRICE_RE = /^\d+(\.\d{1,2})?$/

/** Rupees as typed -> paisa; "" -> null; undefined = not a valid price. */
function priceToMinor(v: string): number | null | undefined {
    const t = v.trim().replace(/,/g, "")
    if (!t) return null
    if (!PRICE_RE.test(t)) return undefined
    const [whole = "0", frac = ""] = t.split(".")
    return Number(whole) * 100 + Number(frac.padEnd(2, "0"))
}
const minorToPrice = (m: number | null) => (m == null ? "" : m % 100 ? (m / 100).toFixed(2) : String(m / 100))

// --- Service ----------------------------------------------------------------------------------------------------------

interface ServiceDraft { name: string; minutes: string; atOnce: string; price: string; active: boolean }
const serviceDraft = (s: JawafServiceRow | null): ServiceDraft => ({
    name: s?.name ?? "", minutes: String(s?.minutes ?? 30), atOnce: String(s?.atOnce ?? 1), price: minorToPrice(s?.priceMinor ?? null), active: s?.active ?? true,
})

function serviceProblem(d: ServiceDraft): string | null {
    if (!d.name.trim()) return "Give the service a name."
    const minutes = Number(d.minutes)
    if (!d.minutes || !Number.isInteger(minutes) || minutes < 1) return "A service takes at least 1 minute."
    if (minutes > JAWAF_SERVICE_MINUTES_MAX) return "A service can take at most 24 hours."
    const atOnce = Number(d.atOnce)
    if (!d.atOnce || atOnce < 1 || atOnce > JAWAF_SERVICE_AT_ONCE_MAX) return `How many at the same time: 1 to ${JAWAF_SERVICE_AT_ONCE_MAX}.`
    const price = priceToMinor(d.price)
    if (price === undefined) return "Write the price in rupees, like 1500 or 1500.50."
    if (price !== null && price > JAWAF_SERVICE_PRICE_MAX_MINOR) return "That price looks too high. Check the number."
    return null
}

/** Add or edit one service. `service` null = a new one. */
export function ServiceSheet({ botId, service, open, onOpenChange, onExitComplete, canManage, pending, onSave, onDelete }: {
    botId: string
    service: JawafServiceRow | null
    open: boolean
    onOpenChange: (o: boolean) => void
    onExitComplete: () => void
    canManage: boolean
    pending: boolean
    onSave: (input: JawafServiceInput) => void
    onDelete: (id: string) => void
}) {
    const [d, setD] = React.useState<ServiceDraft>(() => serviceDraft(service))
    React.useEffect(() => { setD(serviceDraft(service)) }, [service])
    const set = <K extends keyof ServiceDraft>(k: K, v: ServiceDraft[K]) => setD((p) => ({ ...p, [k]: v }))
    const problem = serviceProblem(d)
    const off = !canManage

    const submit = () => {
        if (problem || pending || off) return
        onSave({
            botId,
            ...(service ? { id: service.id } : {}),
            name: d.name.trim(),
            minutes: Number(d.minutes),
            atOnce: Number(d.atOnce),
            priceMinor: priceToMinor(d.price) ?? null,
            active: d.active,
        })
    }

    return (
        <EditorSheet
            open={open}
            onOpenChange={onOpenChange}
            onExitComplete={onExitComplete}
            title={service ? service.name : "Add a service"}
            description="Something people book: a check-up, a haircut, a class. Jawaf offers only free times that fit it."
            onSubmit={submit}
            footer={canManage ? (
                <SheetFooter>
                    {service ? (
                        service.bookings > 0 ? null : (
                            <ConfirmPopover title="Delete this service?" description="It has no bookings. Staff and rooms stop offering it." confirmLabel="Delete" onConfirm={() => onDelete(service.id)} side="top" align="start">
                                <Button type="button" variant="ghost" className="mr-auto cursor-pointer text-red-700 dark:text-red-400" disabled={pending}>Delete</Button>
                            </ConfirmPopover>
                        )
                    ) : null}
                    <Button type="button" variant="outline" className="cursor-pointer" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button type="submit" className="cursor-pointer gap-2" disabled={!!problem || pending}>
                        {pending ? <InlineLoader size={14} label="Saving" /> : null} {service ? "Save" : "Add service"}
                    </Button>
                </SheetFooter>
            ) : null}
        >
            <Field id="svc-name" label="Name">
                <Input id="svc-name" value={d.name} onChange={(e) => set("name", e.target.value)} maxLength={80} disabled={off} placeholder="Dental check-up" className="h-9 text-sm" />
            </Field>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="svc-minutes" label="Minutes" hint="How long one booking takes.">
                    <Input id="svc-minutes" value={d.minutes} onChange={(e) => set("minutes", digits(e.target.value).slice(0, 4))} inputMode="numeric" disabled={off} className="h-9 text-sm" />
                </Field>
                <Field id="svc-price" label="Price in rupees (optional)" hint="Said on a call when asked.">
                    <Input id="svc-price" value={d.price} onChange={(e) => set("price", e.target.value.replace(/[^\d.,]/g, "").slice(0, 12))} inputMode="decimal" placeholder="1500" disabled={off} className="h-9 text-sm" />
                </Field>
            </div>
            <Field
                id="svc-at-once"
                label="How many at the same time"
                hint={`For a service with no staff or room: how many people can book the same time, 1 to ${JAWAF_SERVICE_AT_ONCE_MAX}. A class of 20 is 20. With staff or rooms, each of them takes one booking at a time.`}
            >
                <Input id="svc-at-once" value={d.atOnce} onChange={(e) => set("atOnce", digits(e.target.value).slice(0, 3))} inputMode="numeric" disabled={off} className="h-9 text-sm" />
            </Field>
            <label className="flex items-center justify-between gap-3 text-sm text-neutral-900 dark:text-white">
                <span className="min-w-0">
                    Offered on calls
                    <span className="block text-xs text-neutral-600 dark:text-neutral-400">
                        {service && service.bookings > 0 ? "It has bookings, so it can be turned off but not deleted." : "Turn it off to stop offering it without deleting it."}
                    </span>
                </span>
                <Switch checked={d.active} onCheckedChange={(v) => set("active", v)} disabled={off} />
            </label>
            {problem && d.name ? <p className="text-xs text-neutral-600 dark:text-neutral-400">{problem}</p> : null}
        </EditorSheet>
    )
}

// --- Staff or room ----------------------------------------------------------------------------------------------------

interface ResourceDraft { name: string; kind: JawafResourceKind; active: boolean; serviceIds: string[]; hours: JawafHoursDay[] | null }
const resourceDraft = (r: JawafResourceRow | null): ResourceDraft => ({
    name: r?.name ?? "", kind: r?.kind ?? "staff", active: r?.active ?? true, serviceIds: r?.serviceIds ?? [], hours: r?.hours ?? null,
})

/** Add or edit one person or room: name, kind, which services they do, and optionally their own weekly hours. */
export function ResourceSheet({ botId, resource, services, businessHours, open, onOpenChange, onExitComplete, canManage, pending, onSave, onDelete }: {
    botId: string
    resource: JawafResourceRow | null
    services: JawafServiceRow[]
    businessHours: JawafHoursDay[]
    open: boolean
    onOpenChange: (o: boolean) => void
    onExitComplete: () => void
    canManage: boolean
    pending: boolean
    onSave: (input: JawafResourceInput) => void
    onDelete: (id: string) => void
}) {
    const [d, setD] = React.useState<ResourceDraft>(() => resourceDraft(resource))
    React.useEffect(() => { setD(resourceDraft(resource)) }, [resource])
    const set = <K extends keyof ResourceDraft>(k: K, v: ResourceDraft[K]) => setD((p) => ({ ...p, [k]: v }))
    const off = !canManage
    const problem = !d.name.trim() ? "Give them a name." : d.hours ? weekProblem(d.hours) : null
    const toggleService = (id: string, on: boolean) => set("serviceIds", on ? [...new Set([...d.serviceIds, id])] : d.serviceIds.filter((s) => s !== id))
    const noun = d.kind === "room" ? "room" : "person"

    const submit = () => {
        if (problem || pending || off) return
        onSave({ botId, ...(resource ? { id: resource.id } : {}), name: d.name.trim(), kind: d.kind, active: d.active, serviceIds: d.serviceIds, hours: d.hours })
    }

    return (
        <EditorSheet
            open={open}
            onOpenChange={onOpenChange}
            onExitComplete={onExitComplete}
            title={resource ? resource.name : "Add staff or a room"}
            description="A person or a room takes one booking at a time. Jawaf never books them twice for the same time."
            onSubmit={submit}
            footer={canManage ? (
                <SheetFooter>
                    {resource && resource.bookings === 0 ? (
                        <ConfirmPopover title={`Delete this ${noun}?`} description="They have no bookings. Their own hours and days off go too." confirmLabel="Delete" onConfirm={() => onDelete(resource.id)} side="top" align="start">
                            <Button type="button" variant="ghost" className="mr-auto cursor-pointer text-red-700 dark:text-red-400" disabled={pending}>Delete</Button>
                        </ConfirmPopover>
                    ) : null}
                    <Button type="button" variant="outline" className="cursor-pointer" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button type="submit" className="cursor-pointer gap-2" disabled={!!problem || pending}>
                        {pending ? <InlineLoader size={14} label="Saving" /> : null} {resource ? "Save" : "Add"}
                    </Button>
                </SheetFooter>
            ) : null}
        >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_10rem]">
                <Field id="res-name" label="Name">
                    <Input id="res-name" value={d.name} onChange={(e) => set("name", e.target.value)} maxLength={80} disabled={off} placeholder={d.kind === "room" ? "Room 2" : "Dr. Sharma"} className="h-9 text-sm" />
                </Field>
                <Field id="res-kind" label="Kind">
                    <Select value={d.kind} onValueChange={(v) => set("kind", v as JawafResourceKind)} disabled={off}>
                        <SelectTrigger id="res-kind" className="h-9 w-full cursor-pointer text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent emptyMessage="No kinds">
                            {JAWAF_RESOURCE_KINDS.map((k) => <SelectItem key={k} value={k}>{JAWAF_RESOURCE_KIND_LABELS[k]}</SelectItem>)}
                        </SelectContent>
                    </Select>
                </Field>
            </div>

            <div className="flex flex-col gap-1.5">
                <Label>Services they do</Label>
                {services.length ? (
                    <ul className="flex flex-col gap-2">
                        {services.map((s) => (
                            <li key={s.id}>
                                <label className="flex min-w-0 cursor-pointer items-center gap-2 text-sm text-neutral-900 dark:text-white">
                                    <Checkbox checked={d.serviceIds.includes(s.id)} onCheckedChange={(v) => toggleService(s.id, v === true)} disabled={off} />
                                    <span className="truncate">{s.name}</span>
                                    {!s.active ? <span className="shrink-0 text-xs text-neutral-600 dark:text-neutral-400">(off)</span> : null}
                                </label>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">Add a service first, then pick the ones this {noun} does.</p>
                )}
                <p className="text-xs text-neutral-600 dark:text-neutral-400">A service picked by nobody is booked without staff or a room, up to its &quot;at the same time&quot; limit.</p>
            </div>

            <div className="flex flex-col gap-2">
                <label className="flex items-center justify-between gap-3 text-sm text-neutral-900 dark:text-white">
                    <span className="min-w-0">
                        Own hours
                        <span className="block text-xs text-neutral-600 dark:text-neutral-400">Off = the business hours. On = only these times, inside the business hours.</span>
                    </span>
                    <Switch checked={d.hours !== null} onCheckedChange={(v) => set("hours", v ? businessHours.map((x) => ({ ...x, spans: [...x.spans] })) : null)} disabled={off} />
                </label>
                {d.hours ? <WeekHoursEditor value={d.hours} onChange={(h) => set("hours", h)} disabled={off} idPrefix="res" /> : null}
            </div>

            <label className="flex items-center justify-between gap-3 text-sm text-neutral-900 dark:text-white">
                <span className="min-w-0">
                    Takes bookings
                    <span className="block text-xs text-neutral-600 dark:text-neutral-400">
                        {resource && resource.bookings > 0 ? "They have bookings, so they can be turned off but not deleted." : "Turn off while someone is away for good, without deleting them."}
                    </span>
                </span>
                <Switch checked={d.active} onCheckedChange={(v) => set("active", v)} disabled={off} />
            </label>
            {problem && d.name ? <p className="text-xs text-neutral-600 dark:text-neutral-400">{problem}</p> : null}
        </EditorSheet>
    )
}

// --- Days off ---------------------------------------------------------------------------------------------------------

const WHOLE = "business"

/** Add days off: a date range, a reason, and who (the whole business or one person or room). */
export function ClosureSheet({ botId, today, resources, open, onOpenChange, onExitComplete, pending, onSave }: {
    botId: string
    /** YYYY-MM-DD in Nepal, the earliest pickable day. */
    today: string
    resources: JawafResourceRow[]
    open: boolean
    onOpenChange: (o: boolean) => void
    onExitComplete: () => void
    pending: boolean
    onSave: (input: JawafClosureInput) => void
}) {
    const [startsOn, setStartsOn] = React.useState("")
    const [endsOn, setEndsOn] = React.useState("")
    const [reason, setReason] = React.useState("")
    const [who, setWho] = React.useState<string>(WHOLE)
    const reset = () => { setStartsOn(""); setEndsOn(""); setReason(""); setWho(WHOLE) }

    const last = endsOn || startsOn
    const problem = !startsOn ? "Pick the first day off." : last < startsOn ? "The last day off cannot be before the first." : null
    const submit = () => {
        if (problem || pending) return
        onSave({ botId, startsOn, endsOn: last, reason: reason.trim(), resourceId: who === WHOLE ? null : who })
    }

    return (
        <EditorSheet
            open={open}
            onOpenChange={onOpenChange}
            onExitComplete={() => { reset(); onExitComplete() }}
            title="Add days off"
            description="Jawaf offers no times on these days. Bookings already made stay; move them on Bookings."
            onSubmit={submit}
            footer={(
                <SheetFooter>
                    <Button type="button" variant="outline" className="cursor-pointer" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button type="submit" className="cursor-pointer gap-2" disabled={!!problem || pending}>
                        {pending ? <InlineLoader size={14} label="Saving" /> : null} Add days off
                    </Button>
                </SheetFooter>
            )}
        >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <Field id="cl-from" label="First day">
                    <DatePicker id="cl-from" value={startsOn} onChange={(v) => { setStartsOn(v); if (endsOn && endsOn < v) setEndsOn(v) }} minDate={today} placeholder="Pick a day" />
                </Field>
                <Field id="cl-to" label="Last day" hint="Leave it empty for one day.">
                    <DatePicker id="cl-to" value={endsOn} onChange={setEndsOn} minDate={startsOn || today} placeholder="Same day" />
                </Field>
            </div>
            <Field id="cl-who" label="Who is off">
                <Select value={who} onValueChange={setWho}>
                    <SelectTrigger id="cl-who" className="h-9 w-full cursor-pointer text-sm"><SelectValue /></SelectTrigger>
                    <SelectContent emptyMessage="No staff or rooms yet">
                        <SelectItem value={WHOLE}>The whole business</SelectItem>
                        {resources.map((r) => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}
                    </SelectContent>
                </Select>
            </Field>
            <Field id="cl-reason" label="Reason (optional)" hint={who === WHOLE ? "Callers are told this, like \"We are closed for Dashain\"." : "For the team only; callers just hear the times that are free."}>
                <Input id="cl-reason" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={JAWAF_CLOSURE_REASON_MAX} placeholder="Dashain" className="h-9 text-sm" />
            </Field>
        </EditorSheet>
    )
}
