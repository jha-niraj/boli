"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { CalendarOff, ChevronRight, ConciergeBell, Plus, Trash2, Users } from "lucide-react"
import { Button } from "@repo/ui/components/ui/button"
import { ConfirmPopover } from "@repo/ui/components/ui/confirm-popover"
import { EmptyState } from "@repo/ui/components/ui/empty-state"
import { Label } from "@repo/ui/components/ui/label"
import { RadioGroup, RadioGroupItem } from "@repo/ui/components/ui/radio-group"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { SortableList } from "@repo/ui/components/sortable-list"
import { Switch } from "@repo/ui/components/ui/switch"
import { toast } from "@repo/ui/components/ui/toast"
import { cn } from "@repo/ui/lib/utils"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { JAWAF_BOOKING_MODES, JAWAF_RESOURCE_KIND_LABELS, type JawafBookingMode } from "@repo/boli/jawaf"
import type { ActionResult } from "@repo/errors"
import {
    addJawafClosure, deleteJawafResource, deleteJawafService, getJawafBookingSetup, removeJawafClosure, reorderJawafResources, reorderJawafServices,
    saveJawafBookingSettings, saveJawafBusinessHours, saveJawafResource, saveJawafService,
} from "@/actions/jawaf-booking-setup.action"
import { JAWAF_CARD, unwrap } from "@/components/jawaf/keys"
import type { JawafBookingSetup, JawafHoursDay, JawafResourceRow, JawafServiceRow } from "@/types/jawaf-settings"
import { ClosureSheet, ResourceSheet, ServiceSheet } from "./booking-sheets"
import { formatDay, formatRupees, SETTINGS_KEYS } from "./settings-keys"
import { BookingsTabSkeleton } from "./tab-skeletons"
import { WeekHoursEditor, weekProblem } from "./week-hours-editor"

const MODE: Record<JawafBookingMode, { label: string; hint: string }> = {
    hold: { label: "Hold for the team to confirm", hint: "Jawaf holds the time and tells the caller the team will confirm. You confirm it on Bookings." },
    direct: { label: "Book directly when the time is free", hint: "Jawaf books a free time on the call. You can still move or cancel it on Bookings." },
}

/** The list ceiling (AGENTS section 10): about 14 rows, then the list scrolls inside. */
const LIST_VIEWPORT = "max-h-[48rem]"

function Card({ title, description, action, children, className }: { title: string; description: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
    return (
        <section className={cn(JAWAF_CARD, "flex flex-col gap-3 p-4 sm:p-5", className)}>
            <div className="flex min-w-0 items-start justify-between gap-3">
                <div className="min-w-0">
                    <h2 className="text-base font-semibold text-neutral-900 dark:text-white">{title}</h2>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">{description}</p>
                </div>
                {action}
            </div>
            {children}
        </section>
    )
}

/** Write -> the fresh tab, set straight into the query (every booking-setup action answers with the whole tab). */
function useSetupWrite<I>(botId: string, fn: (input: I) => Promise<ActionResult<JawafBookingSetup>>, done: string, onDone?: () => void) {
    const queryClient = useQueryClient()
    return useMutation({
        mutationFn: async (input: I) => unwrap(await fn(input), "Your changes could not be saved."),
        onSuccess: (setup) => {
            queryClient.setQueryData(SETTINGS_KEYS.bookingSetup(botId), setup)
            toast.success(done)
            onDone?.()
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Your changes could not be saved."),
    })
}

/**
 * Settings > Bookings (plan/main/jawaf/jawaf-voice.md task 10, the settings part): bookings on / off and the mode, the
 * services, staff and rooms, the business's weekly hours and days off. The switch card and the hours save with their
 * own Save; services, staff and rooms and days off save one at a time from their sheets (2+ fields -> a right sheet).
 */
export function BookingsTab({ botId, initial, canManage, today }: { botId: string; initial: JawafBookingSetup | null; canManage: boolean; today: string }) {
    const query = useQuery({
        queryKey: SETTINGS_KEYS.bookingSetup(botId),
        queryFn: async () => unwrap(await getJawafBookingSetup(botId)),
        initialData: initial ?? undefined,
    })
    if (!query.data) {
        if (query.isError) return <p className="text-sm text-neutral-600 dark:text-neutral-400">The booking settings could not be loaded. Reload the page to try again.</p>
        return <BookingsTabSkeleton />
    }
    return <BookingsBody setup={query.data} canManage={canManage} today={today} />
}

function BookingsBody({ setup, canManage, today }: { setup: JawafBookingSetup; canManage: boolean; today: string }) {
    const botId = setup.botId
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <SwitchCard setup={setup} canManage={canManage} />
            <ServicesCard setup={setup} canManage={canManage} />
            <ResourcesCard setup={setup} canManage={canManage} />
            <HoursCard key={JSON.stringify(setup.hours)} botId={botId} hours={setup.hours} canManage={canManage} />
            <ClosuresCard setup={setup} canManage={canManage} today={today} />
        </div>
    )
}

// --- On / off and mode -------------------------------------------------------------------------------------------------

function SwitchCard({ setup, canManage }: { setup: JawafBookingSetup; canManage: boolean }) {
    const [enabled, setEnabled] = React.useState(setup.bookingsEnabled)
    const [mode, setMode] = React.useState<JawafBookingMode>(setup.bookingMode)
    React.useEffect(() => { setEnabled(setup.bookingsEnabled); setMode(setup.bookingMode) }, [setup.bookingsEnabled, setup.bookingMode])
    const save = useSetupWrite(setup.botId, saveJawafBookingSettings, "Saved")
    const dirty = enabled !== setup.bookingsEnabled || mode !== setup.bookingMode
    const off = !canManage

    return (
        <Card title="Bookings" description="Let callers book a time. Only free times are offered: inside your hours, not on days off, never twice for one person or room.">
            <div className="flex min-w-0 items-center gap-3">
                <div className="min-w-0 flex-1">
                    <Label htmlFor="bk-on" className="text-sm font-normal text-neutral-900 dark:text-white">Take bookings on calls</Label>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">Needs Voice on, and at least one service.</p>
                </div>
                <Switch id="bk-on" checked={enabled} onCheckedChange={setEnabled} disabled={off} />
            </div>
            <RadioGroup value={mode} onValueChange={(v) => setMode(v as JawafBookingMode)} disabled={off} className="gap-3" aria-label="When a caller picks a time">
                {JAWAF_BOOKING_MODES.map((m) => (
                    <label key={m} htmlFor={`bk-mode-${m}`} className={cn("flex min-w-0 cursor-pointer items-start gap-3 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800", mode === m && "border-neutral-400 dark:border-neutral-600")}>
                        <RadioGroupItem id={`bk-mode-${m}`} value={m} className="mt-0.5" />
                        <span className="min-w-0">
                            <span className="block text-sm text-neutral-900 dark:text-white">{MODE[m].label}{m === "hold" ? " (default)" : ""}</span>
                            <span className="block text-xs text-neutral-600 dark:text-neutral-400">{MODE[m].hint}</span>
                        </span>
                    </label>
                ))}
            </RadioGroup>
            {canManage && dirty ? (
                <div className="flex items-center justify-end gap-2">
                    <Button type="button" variant="ghost" className="cursor-pointer" onClick={() => { setEnabled(setup.bookingsEnabled); setMode(setup.bookingMode) }}>Discard changes</Button>
                    <Button type="button" className="cursor-pointer gap-2" disabled={save.isPending} onClick={() => save.mutate({ botId: setup.botId, bookingsEnabled: enabled, bookingMode: mode })}>
                        {save.isPending ? <InlineLoader size={14} label="Saving" /> : null} Save changes
                    </Button>
                </div>
            ) : null}
        </Card>
    )
}

// --- Services ----------------------------------------------------------------------------------------------------------

function serviceLine(s: JawafServiceRow): string {
    const parts = [`${s.minutes} min`]
    if (s.priceMinor != null) parts.push(formatRupees(s.priceMinor))
    if (s.atOnce > 1) parts.push(`${s.atOnce} at the same time`)
    if (!s.active) parts.push("Off")
    return parts.join(" - ")
}

/** One draggable row that opens its sheet (another row's press swaps the sheet: data-sheet-keep-open). */
function ListRow({ title, line, selected, handle, dragging, onOpen }: { title: string; line: string; selected: boolean; handle: React.ReactNode; dragging: boolean; onOpen: () => void }) {
    return (
        <div
            data-sheet-keep-open
            role="button"
            tabIndex={0}
            onClick={onOpen}
            onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onOpen() } }}
            className={cn(
                "flex min-w-0 cursor-pointer items-center gap-2 px-1 py-2.5 transition-colors hover:bg-neutral-50 dark:hover:bg-neutral-800/50",
                dragging && "rounded-xl bg-white shadow-lg dark:bg-neutral-900",
                selected && "bg-neutral-50 dark:bg-neutral-800/50",
            )}
        >
            <span onClick={(e) => e.stopPropagation()}>{handle}</span>
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm text-neutral-900 dark:text-white">{title}</p>
                <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">{line}</p>
            </div>
            <ChevronRight aria-hidden className="h-4 w-4 shrink-0 text-neutral-400" />
        </div>
    )
}

function ServicesCard({ setup, canManage }: { setup: JawafBookingSetup; canManage: boolean }) {
    const botId = setup.botId
    const queryClient = useQueryClient()
    const [editingId, setEditingId] = React.useState<string | null>(null)
    const [isNew, setIsNew] = React.useState(false)
    const [open, setOpen] = React.useState(false)
    const close = () => setOpen(false)
    const save = useSetupWrite(botId, saveJawafService, "Saved", close)
    const remove = useSetupWrite(botId, deleteJawafService, "Service deleted", close)
    const reorder = useSetupWrite(botId, reorderJawafServices, "Order saved")
    const editing = editingId ? setup.services.find((s) => s.id === editingId) ?? null : null

    const onReorder = (next: JawafServiceRow[]) => {
        // Show the new order at once; the action's answer replaces it.
        queryClient.setQueryData<JawafBookingSetup>(SETTINGS_KEYS.bookingSetup(botId), (prev) => (prev ? { ...prev, services: next } : prev))
        reorder.mutate({ botId, ids: next.map((s) => s.id) })
    }

    return (
        <Card
            title="Services"
            description="What people can book, how long it takes and what it costs. Drag to set the order Jawaf offers them in."
            action={canManage ? (
                <Button type="button" variant="outline" size="sm" className="shrink-0 cursor-pointer gap-1.5" data-sheet-keep-open onClick={() => { setEditingId(null); setIsNew(true); setOpen(true) }}>
                    <Plus className="h-3.5 w-3.5" /> Add service
                </Button>
            ) : undefined}
        >
            {setup.services.length ? (
                <ScrollArea orientation="vertical" viewportClassName={LIST_VIEWPORT}>
                    <SortableList
                        items={setup.services}
                        getId={(s) => s.id}
                        onReorder={onReorder}
                        disabled={!canManage || reorder.isPending}
                        className="flex flex-col divide-y divide-neutral-200 dark:divide-neutral-800"
                        handleLabel={(s) => `Move ${s.name}`}
                        renderItem={(s, { handle, dragging }) => (
                            <ListRow title={s.name} line={serviceLine(s)} selected={open && editingId === s.id} handle={handle} dragging={dragging} onOpen={() => { setEditingId(s.id); setIsNew(false); setOpen(true) }} />
                        )}
                    />
                </ScrollArea>
            ) : (
                <EmptyState bordered={false} icon={<ConciergeBell />} title="No services yet" description="Add what people book, like a check-up or a haircut, with how long it takes." />
            )}
            <ServiceSheet
                botId={botId}
                service={isNew ? null : editing}
                open={open}
                onOpenChange={setOpen}
                onExitComplete={() => { setEditingId(null); setIsNew(false) }}
                canManage={canManage}
                pending={save.isPending || remove.isPending}
                onSave={(input) => save.mutate(input)}
                onDelete={(id) => remove.mutate({ botId, id })}
            />
        </Card>
    )
}

// --- Staff and rooms ---------------------------------------------------------------------------------------------------

function resourceLine(r: JawafResourceRow, services: JawafServiceRow[]): string {
    const names = services.filter((s) => r.serviceIds.includes(s.id)).map((s) => s.name)
    const parts: string[] = [JAWAF_RESOURCE_KIND_LABELS[r.kind]]
    parts.push(names.length ? names.join(", ") : "No services yet")
    if (r.hours) parts.push("Own hours")
    if (!r.active) parts.push("Off")
    return parts.join(" - ")
}

function ResourcesCard({ setup, canManage }: { setup: JawafBookingSetup; canManage: boolean }) {
    const botId = setup.botId
    const queryClient = useQueryClient()
    const [editingId, setEditingId] = React.useState<string | null>(null)
    const [isNew, setIsNew] = React.useState(false)
    const [open, setOpen] = React.useState(false)
    const close = () => setOpen(false)
    const save = useSetupWrite(botId, saveJawafResource, "Saved", close)
    const remove = useSetupWrite(botId, deleteJawafResource, "Deleted", close)
    const reorder = useSetupWrite(botId, reorderJawafResources, "Order saved")
    const editing = editingId ? setup.resources.find((r) => r.id === editingId) ?? null : null

    const onReorder = (next: JawafResourceRow[]) => {
        queryClient.setQueryData<JawafBookingSetup>(SETTINGS_KEYS.bookingSetup(botId), (prev) => (prev ? { ...prev, resources: next } : prev))
        reorder.mutate({ botId, ids: next.map((r) => r.id) })
    }

    return (
        <Card
            title="Staff and rooms"
            description="Optional. Add people or rooms when a service needs one of them; each takes one booking at a time."
            action={canManage ? (
                <Button type="button" variant="outline" size="sm" className="shrink-0 cursor-pointer gap-1.5" data-sheet-keep-open onClick={() => { setEditingId(null); setIsNew(true); setOpen(true) }}>
                    <Plus className="h-3.5 w-3.5" /> Add
                </Button>
            ) : undefined}
        >
            {setup.resources.length ? (
                <ScrollArea orientation="vertical" viewportClassName={LIST_VIEWPORT}>
                    <SortableList
                        items={setup.resources}
                        getId={(r) => r.id}
                        onReorder={onReorder}
                        disabled={!canManage || reorder.isPending}
                        className="flex flex-col divide-y divide-neutral-200 dark:divide-neutral-800"
                        handleLabel={(r) => `Move ${r.name}`}
                        renderItem={(r, { handle, dragging }) => (
                            <ListRow title={r.name} line={resourceLine(r, setup.services)} selected={open && editingId === r.id} handle={handle} dragging={dragging} onOpen={() => { setEditingId(r.id); setIsNew(false); setOpen(true) }} />
                        )}
                    />
                </ScrollArea>
            ) : (
                <EmptyState bordered={false} icon={<Users />} title="No staff or rooms" description="Fine for a business where anyone can take any booking. Add them when a service needs a certain person or room." />
            )}
            <ResourceSheet
                botId={botId}
                resource={isNew ? null : editing}
                services={setup.services}
                businessHours={setup.hours}
                open={open}
                onOpenChange={setOpen}
                onExitComplete={() => { setEditingId(null); setIsNew(false) }}
                canManage={canManage}
                pending={save.isPending || remove.isPending}
                onSave={(input) => save.mutate(input)}
                onDelete={(id) => remove.mutate({ botId, id })}
            />
        </Card>
    )
}

// --- Opening hours -----------------------------------------------------------------------------------------------------

/** Keyed on the stored hours, so a save (or another tab's change) starts the draft again. */
function HoursCard({ botId, hours, canManage }: { botId: string; hours: JawafHoursDay[]; canManage: boolean }) {
    const [draft, setDraft] = React.useState<JawafHoursDay[]>(hours)
    const save = useSetupWrite(botId, saveJawafBusinessHours, "Saved")
    const dirty = JSON.stringify(draft) !== JSON.stringify(hours)
    const problem = weekProblem(draft)
    const allClosed = hours.every((d) => d.spans.length === 0)

    return (
        <Card title="Opening hours" description="Nepal time. Jawaf offers times only inside these hours. A day with no hours is closed.">
            {allClosed && !dirty ? <p className="text-xs text-neutral-600 dark:text-neutral-400">No hours yet, so no time can be booked. Turn on the days you open.</p> : null}
            <WeekHoursEditor value={draft} onChange={setDraft} disabled={!canManage} idPrefix="biz" />
            {canManage && dirty ? (
                <div className="flex flex-wrap items-center justify-end gap-2">
                    {problem ? <p className="mr-auto text-xs text-neutral-600 dark:text-neutral-400">{problem}</p> : null}
                    <Button type="button" variant="ghost" className="cursor-pointer" onClick={() => setDraft(hours)}>Discard changes</Button>
                    <Button type="button" className="cursor-pointer gap-2" disabled={!!problem || save.isPending} onClick={() => save.mutate({ botId, days: draft })}>
                        {save.isPending ? <InlineLoader size={14} label="Saving" /> : null} Save hours
                    </Button>
                </div>
            ) : null}
        </Card>
    )
}

// --- Days off ----------------------------------------------------------------------------------------------------------

function ClosuresCard({ setup, canManage, today }: { setup: JawafBookingSetup; canManage: boolean; today: string }) {
    const botId = setup.botId
    const [open, setOpen] = React.useState(false)
    const add = useSetupWrite(botId, addJawafClosure, "Days off added", () => setOpen(false))
    const remove = useSetupWrite(botId, removeJawafClosure, "Days off removed")
    const whoName = (id: string | null) => (id ? setup.resources.find((r) => r.id === id)?.name ?? "Removed" : "Whole business")

    return (
        <Card
            title="Days off"
            description="Holidays for the whole business, or one person's leave. Past days off are not shown."
            action={canManage ? (
                <Button type="button" variant="outline" size="sm" className="shrink-0 cursor-pointer gap-1.5" data-sheet-keep-open onClick={() => setOpen(true)}>
                    <Plus className="h-3.5 w-3.5" /> Add days off
                </Button>
            ) : undefined}
        >
            {setup.closures.length ? (
                <ScrollArea orientation="vertical" viewportClassName={LIST_VIEWPORT}>
                    <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                        {setup.closures.map((c) => (
                            <li key={c.id} className="flex min-w-0 items-center gap-3 py-2.5">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm text-neutral-900 dark:text-white">
                                        {c.startsOn === c.endsOn ? formatDay(c.startsOn) : `${formatDay(c.startsOn)} to ${formatDay(c.endsOn)}`}
                                    </p>
                                    <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">{whoName(c.resourceId)}{c.reason ? ` - ${c.reason}` : ""}</p>
                                </div>
                                {canManage ? (
                                    <ConfirmPopover title="Remove these days off?" description="Jawaf offers times on these days again." confirmLabel="Remove" onConfirm={() => remove.mutateAsync({ botId, id: c.id }).then(() => undefined, () => undefined)} align="end">
                                        <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0 cursor-pointer rounded-full" aria-label="Remove these days off" disabled={remove.isPending}>
                                            <Trash2 className="h-3.5 w-3.5" />
                                        </Button>
                                    </ConfirmPopover>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </ScrollArea>
            ) : (
                <EmptyState bordered={false} icon={<CalendarOff />} title="No days off coming up" description="Add Dashain, Tihar or anyone's leave, and Jawaf will not offer those days." />
            )}
            <ClosureSheet
                botId={botId}
                today={today}
                resources={setup.resources}
                open={open}
                onOpenChange={setOpen}
                onExitComplete={() => undefined}
                pending={add.isPending}
                onSave={(input) => add.mutate(input)}
            />
        </Card>
    )
}
