'use client'

import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, X } from 'lucide-react'
import { Button } from '@repo/ui/components/ui/button'
import { DatePicker } from '@repo/ui/components/ui/date-picker'
import { InlineNote } from '@repo/ui/components/ui/inline-note'
import { ScrollArea } from '@repo/ui/components/ui/scroll-area'
import { Skeleton } from '@repo/ui/components/ui/skeleton'
import { cn } from '@repo/ui/lib/utils'
import { getKuraFreeTimes, getKuraPeek } from '@/actions/ai/kura-peek.action'
import { nepalSlot } from '@/lib/ai/cards'
import { TIME_CHOICE, type KuraConfirmCard, type KuraRef } from '@/lib/ai/protocol'
import { isPeekKind, type KuraPeekData } from '@/lib/ai/types'
import type { PressFn } from './kura-parts'

/**
 * The right column's quick look (plan/main/kura/kura-tools.md task 6): a row a tool listed - a chat or call (summary,
 * follow-ups, the newest messages), a contact or a booking - read by a Server Action that checks the session and the
 * workspace itself. Vertical scroll only; long words wrap, nothing scrolls sideways.
 *
 * And the move-booking form drawn inside its card: a day, then that day's free times; pressing "Move booking" SENDS the
 * chosen time as the card's answer (`confirm@<ISO>`) and the route makes the change - never this component.
 */

const KIND_WORD: Record<KuraPeekData['kind'], string> = { conversation: 'Chat', call: 'Call', contact: 'Contact', booking: 'Booking' }

async function fetchPeek(ref: KuraRef): Promise<KuraPeekData> {
    if (!isPeekKind(ref.kind)) throw new Error('This row has no quick look.')
    const res = await getKuraPeek({ kind: ref.kind, id: ref.id })
    if (!res.success) throw new Error(res.error ?? 'That could not be opened.')
    return res.data
}

export function PeekPanel({ peek, onClose }: { peek: KuraRef; onClose: () => void }) {
    const { data, isPending, isError, error, refetch } = useQuery({
        queryKey: ['kura', 'peek', peek.kind, peek.id],
        queryFn: () => fetchPeek(peek),
    })
    const kind = isPeekKind(peek.kind) ? KIND_WORD[peek.kind] : 'Quick look'
    return (
        <section aria-label={`Quick look: ${kind}`} className="flex min-h-0 min-w-0 flex-1 flex-col" data-sheet-keep-open>
            <div className="flex min-w-0 shrink-0 items-center gap-2 px-4 pb-2 pt-3">
                <p className="min-w-0 flex-1 truncate text-xs font-medium text-neutral-600 dark:text-neutral-400">Quick look - {kind}</p>
                <Button type="button" variant="ghost" size="icon-sm" onClick={onClose} aria-label="Close the quick look" className="h-8 w-8 shrink-0 cursor-pointer text-neutral-600 dark:text-neutral-400">
                    <X className="h-4 w-4" />
                </Button>
            </div>
            <ScrollArea orientation="vertical" className="min-h-0 min-w-0 flex-1">
                <div className="flex min-w-0 flex-col gap-4 px-4 pb-6">
                    {isPending ? <PeekSkeleton /> : isError ? (
                        <div className="flex flex-col items-start gap-2">
                            <InlineNote icon={<CircleAlert />} tone="danger">{error instanceof Error ? error.message : 'That could not be opened.'}</InlineNote>
                            <Button type="button" size="sm" variant="outline" className="cursor-pointer" onClick={() => refetch()}>Try again</Button>
                        </div>
                    ) : <PeekBody data={data} />}
                </div>
            </ScrollArea>
        </section>
    )
}

function PeekBody({ data }: { data: KuraPeekData }) {
    return (
        <>
            <div className="min-w-0">
                <h3 className="break-words text-base font-semibold text-neutral-900 dark:text-white">{data.title}</h3>
                {data.sub ? <p className="mt-0.5 break-words text-xs text-neutral-600 dark:text-neutral-400">{data.sub}</p> : null}
            </div>
            {data.facts.length ? (
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5 text-sm">
                    {data.facts.map((f, i) => (
                        <div key={`${f.label}-${i}`} className="contents">
                            <dt className="text-neutral-600 dark:text-neutral-400">{f.label}</dt>
                            <dd className="min-w-0 whitespace-pre-wrap break-words text-neutral-900 dark:text-neutral-100">{f.value}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}
            {data.summary ? (
                <div className="min-w-0">
                    <p className="mb-1 text-xs font-medium text-neutral-600 dark:text-neutral-400">Summary</p>
                    <p className="whitespace-pre-wrap break-words text-sm text-neutral-800 dark:text-neutral-200">{data.summary}</p>
                </div>
            ) : null}
            {data.followUps?.length ? (
                <div className="min-w-0">
                    <p className="mb-1 text-xs font-medium text-neutral-600 dark:text-neutral-400">Follow-ups</p>
                    <ul className="flex flex-col divide-y divide-neutral-100 dark:divide-neutral-800">
                        {data.followUps.map((f, i) => (
                            <li key={i} className="flex min-w-0 items-start gap-3 py-2 text-sm">
                                <span className={cn('min-w-0 flex-1 break-words', f.done ? 'text-neutral-500 line-through' : 'text-neutral-900 dark:text-neutral-100')}>{f.text}</span>
                                <span className="shrink-0 text-xs text-neutral-600 dark:text-neutral-400">{f.done ? 'Done' : 'Open'}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            ) : null}
            {data.messages?.length ? (
                <div className="min-w-0">
                    <p className="mb-1.5 text-xs font-medium text-neutral-600 dark:text-neutral-400">
                        {data.messagesTotal && data.messagesTotal > data.messages.length ? `The last ${data.messages.length} of ${data.messagesTotal} messages` : 'Messages'}
                    </p>
                    <ol className="flex min-w-0 flex-col gap-2">
                        {data.messages.map((m, i) => (
                            <li key={i} className={cn('min-w-0 max-w-[90%] rounded-2xl px-3 py-2 text-sm', m.from === 'visitor' ? 'self-start bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100' : 'self-end bg-boli-sky-wash text-neutral-900 dark:text-neutral-100')}>
                                <span className="sr-only">{m.from === 'visitor' ? 'Visitor: ' : 'Bot: '}</span>
                                <span className="whitespace-pre-wrap break-words">{m.text}</span>
                            </li>
                        ))}
                    </ol>
                </div>
            ) : null}
        </>
    )
}

/** Shaped like the body: title and line, three facts, a few message bubbles. */
function PeekSkeleton() {
    return (
        <div className="flex min-w-0 flex-col gap-4" aria-hidden>
            <div className="flex flex-col gap-1.5">
                <Skeleton className="h-5 w-2/3 rounded-md" />
                <Skeleton className="h-3 w-1/3 rounded-md" />
            </div>
            <div className="flex flex-col gap-2">
                {[0, 1, 2].map((i) => <Skeleton key={i} className="h-4 w-full rounded-md" />)}
            </div>
            <div className="flex flex-col gap-2">
                <Skeleton className="h-9 w-3/4 self-start rounded-2xl" />
                <Skeleton className="h-9 w-2/3 self-end rounded-2xl" />
                <Skeleton className="h-9 w-3/5 self-start rounded-2xl" />
            </div>
        </div>
    )
}

// ─── The move-booking form ─────────────────────────────────────────────────────

const NEPAL_ISO = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kathmandu', year: 'numeric', month: '2-digit', day: '2-digit' })
const NEPAL_TIME = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kathmandu', hour: 'numeric', minute: '2-digit', hour12: true })
const nepalDay = (d: Date): string => NEPAL_ISO.format(d)

async function fetchFreeTimes(bookingId: string, day: string): Promise<string[]> {
    const res = await getKuraFreeTimes({ bookingId, day })
    if (!res.success) throw new Error(res.error ?? 'The free times could not be read.')
    return res.data
}

/** Minutes after midnight in Nepal (UTC+5:45) of an ISO instant. */
function nepalMinutesOf(iso: string): number {
    const m = Math.floor(Date.parse(iso) / 60_000) + 345
    return ((m % 1440) + 1440) % 1440
}

export function TimeForm({ card, busy, onPress }: { card: KuraConfirmCard; busy: boolean; onPress: PressFn }) {
    const form = card.form
    const today = nepalDay(new Date())
    const current = form ? new Date(form.current) : new Date()
    const fromBooking = Number.isFinite(current.getTime()) && nepalDay(current) >= today ? nepalDay(current) : today
    // The day they asked for ("2 pm tomorrow"), else the booking's own day (task 12b).
    const wantDay = form?.want?.day
    const start = wantDay && /^\d{4}-\d{2}-\d{2}$/.test(wantDay) && wantDay >= today ? wantDay : fromBooking
    const [day, setDay] = useState(start)
    const [chosen, setChosen] = useState<string | null>(null)
    /** They changed the day or picked a time themselves: the suggestion stops. */
    const [touched, setTouched] = useState(false)
    const { data, isPending, isError, error } = useQuery({
        queryKey: ['kura', 'free-times', form?.bookingId ?? '', day],
        queryFn: () => fetchFreeTimes(form?.bookingId ?? '', day),
        enabled: !!form,
        staleTime: 30_000,
    })
    if (!form) return null
    const times = (data ?? []).filter((t) => t !== form.current)
    // Preselect the first free time matching what they said (most literal reading first), on the day they asked for.
    const suggested = !touched && day === start && form.want?.minutes?.length
        ? form.want.minutes.map((m) => times.find((t) => nepalMinutesOf(t) === m)).find((t): t is string => !!t) ?? null
        : null
    const picked = chosen ?? suggested
    return (
        <div className="mt-3 flex min-w-0 flex-col gap-3">
            <DatePicker value={day} minDate={today} onChange={(v) => { setDay(v); setChosen(null); setTouched(true) }} disabled={busy} className="w-full" />
            {isPending ? (
                <div className="flex flex-wrap gap-1.5" aria-hidden>
                    {[0, 1, 2, 3, 4, 5].map((i) => <Skeleton key={i} className="h-8 w-20 rounded-full" />)}
                </div>
            ) : isError ? (
                <InlineNote icon={<CircleAlert />} tone="warning">{error instanceof Error ? error.message : 'The free times could not be read.'}</InlineNote>
            ) : times.length ? (
                <div role="radiogroup" aria-label="Free times" className="flex min-w-0 flex-wrap gap-1.5">
                    {times.map((t) => (
                        <Button
                            key={t}
                            type="button"
                            size="sm"
                            role="radio"
                            aria-checked={picked === t}
                            variant={picked === t ? 'default' : 'outline'}
                            disabled={busy}
                            onClick={() => { setChosen(t); setTouched(true) }}
                            className="h-8 cursor-pointer px-3 text-xs tabular-nums"
                        >
                            {NEPAL_TIME.format(new Date(t))}
                        </Button>
                    ))}
                </div>
            ) : (
                <InlineNote>No free time that day. Pick another day.</InlineNote>
            )}
            <div className="flex flex-wrap items-center gap-2">
                <Button
                    type="button"
                    size="sm"
                    disabled={busy || !picked}
                    className="cursor-pointer"
                    onClick={() => { if (picked) onPress(card.id, `${TIME_CHOICE}${picked}`, `${card.confirmLabel}: ${nepalSlot(new Date(picked))}`) }}
                >
                    {card.confirmLabel}
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} className="cursor-pointer" onClick={() => onPress(card.id, 'cancel', card.cancelLabel ?? 'Not now')}>
                    {card.cancelLabel ?? 'Not now'}
                </Button>
            </div>
        </div>
    )
}
