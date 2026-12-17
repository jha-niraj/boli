'use client'

import { ArrowUpRight, Check, CircleAlert, ExternalLink, Minus, PanelRight, Wrench } from 'lucide-react'
import { AppLink } from '@repo/ui/components/app-link'
import { Button } from '@repo/ui/components/ui/button'
import { ScrollArea } from '@repo/ui/components/ui/scroll-area'
import { cn } from '@repo/ui/lib/utils'
import { SpinnerDots } from '@repo/brand/loaders/spinners'
import { cardStateWord } from '@/lib/ai/cards'
import type { KuraCard, KuraCardState, KuraOutcome, KuraPart, KuraRecordRow, KuraRecords } from '@/lib/ai/protocol'
import { isPeekKind } from '@/lib/ai/types'
import { SKY_TEXT } from '@/components/platform/sky'
import { useKuraCardContext } from './kura-card-context'
import { TimeForm } from './kura-peek'

/**
 * Kura's tool parts: the tool line, rows a tool found (web sources are rows with a `url`, opened in a new tab), the outcome of a pressed card, the one-line pointer to a card
 * waiting in the right column, and the card itself (confirm or question).
 *
 * A card is a helping hand, never a blocker: it never disables or covers the composer, and typing instead always works
 * (a plain "yes" under one open confirm card counts as pressing it). Pressing a button SENDS A MESSAGE (`onPress`); the
 * route makes the change stored with the card, once.
 */

const BOX = 'w-full min-w-0 max-w-full rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900'

export function ToolLine({ part }: { part: Extract<KuraPart, { type: 'tool' }> }) {
    return (
        <div className="flex min-w-0 items-center gap-1.5 text-xs text-neutral-600 dark:text-neutral-400">
            {part.running ? <SpinnerDots size={14} /> : part.ok ? <Wrench className="h-3.5 w-3.5 shrink-0" /> : <CircleAlert className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />}
            <span className="min-w-0 truncate">{part.running ? `${part.label}...` : part.ok ? part.label : `${part.label} - it did not work`}</span>
        </div>
    )
}

const plural = (n: number) => n.toLocaleString('en-GB')

/**
 * Rows a tool found, under the reply. About ten show, then the list scrolls inside its own box. Rows that stand for
 * something carry their number (the person and Kura both say "row 2"; the model never sees ids), and a chat, call,
 * contact or booking opens a quick look in the right column.
 */
export function RecordsList({ records }: { records: KuraRecords }) {
    const { onPeek } = useKuraCardContext()
    const total = records.total ?? records.rows.length
    const numbered = records.rows.some((r) => r.ref)
    if (!records.rows.length) return null
    return (
        <section aria-label={records.title} className={cn(BOX, 'overflow-hidden')}>
            <div className="flex min-w-0 items-center gap-2 px-4 pb-1.5 pt-3">
                <h3 className="min-w-0 flex-1 truncate text-sm font-semibold text-neutral-900 dark:text-white">{records.title}</h3>
                <span className="shrink-0 text-xs tabular-nums text-neutral-600 dark:text-neutral-400">
                    {total > records.rows.length ? `First ${records.rows.length} of ${plural(total)}` : plural(total)}
                </span>
            </div>
            <ScrollArea orientation="vertical" viewportClassName="max-h-[27rem]">
                <ul className="flex min-w-0 flex-col divide-y divide-neutral-100 px-4 dark:divide-neutral-800">
                    {records.rows.map((r, i) => (
                        <li key={r.ref ? `${r.ref.kind}-${r.ref.id}` : r.url ?? `row-${i}`} className="min-w-0">
                            {r.url ? (
                                // A web source: opens the page in a new tab (never this app's router).
                                <a href={r.url} target="_blank" rel="noopener noreferrer nofollow" className="group flex min-w-0 cursor-pointer items-center gap-3 py-2.5">
                                    <RowText row={r} link />
                                    <ExternalLink aria-hidden className="h-3.5 w-3.5 shrink-0 text-neutral-500 group-hover:text-neutral-900 dark:group-hover:text-white" />
                                </a>
                            ) : r.ref && isPeekKind(r.ref.kind) ? (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => { if (r.ref) onPeek(r.ref) }}
                                    className="-mx-2 flex h-auto w-[calc(100%+1rem)] min-w-0 cursor-pointer items-center justify-start gap-3 rounded-xl px-2 py-2.5 text-left font-normal"
                                    data-sheet-keep-open
                                >
                                    <RowNumber n={i + 1} />
                                    <RowText row={r} />
                                    {r.meta ? <span className="max-w-[45%] shrink-0 truncate text-xs tabular-nums text-neutral-600 dark:text-neutral-400">{r.meta}</span> : null}
                                    <PanelRight aria-hidden className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                                </Button>
                            ) : (
                                <div className="flex min-w-0 items-center gap-3 py-2.5">
                                    {numbered ? <RowNumber n={i + 1} /> : null}
                                    <RowText row={r} />
                                    {r.meta ? <span className="max-w-[45%] shrink-0 truncate text-xs tabular-nums text-neutral-600 dark:text-neutral-400">{r.meta}</span> : null}
                                </div>
                            )}
                        </li>
                    ))}
                </ul>
            </ScrollArea>
            {records.all ? (
                <div className="px-2 pb-2 pt-1">
                    <Button asChild size="sm" variant="ghost" className="cursor-pointer gap-1.5 text-xs">
                        <AppLink href={records.all.href}>{records.all.label}<ArrowUpRight className="h-3.5 w-3.5" /></AppLink>
                    </Button>
                </div>
            ) : null}
        </section>
    )
}

function RowNumber({ n }: { n: number }) {
    return <span aria-label={`Row ${n}`} className="w-5 shrink-0 text-right text-xs tabular-nums text-neutral-500 dark:text-neutral-400">{n}</span>
}

function RowText({ row, link }: { row: KuraRecordRow; link?: boolean }) {
    return (
        <span className="flex min-w-0 flex-1 flex-col">
            <span className={cn('truncate text-sm font-medium text-neutral-900 dark:text-white', link && 'group-hover:underline')}>{row.title}</span>
            {row.sub ? <span className="truncate text-xs text-neutral-600 dark:text-neutral-400">{row.sub}</span> : null}
        </span>
    )
}

/** What Boli did after a press, in the server's own words - never the model's. */
export function OutcomeLine({ outcome }: { outcome: KuraOutcome }) {
    const Icon = outcome.ok ? Check : CircleAlert
    return (
        <div role="status" className={cn(BOX, 'flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3')}>
            <span aria-hidden className={cn('flex h-6 w-6 shrink-0 items-center justify-center rounded-full', outcome.ok ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-900' : 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-400')}>
                <Icon className="h-3.5 w-3.5" />
            </span>
            <p className="min-w-0 flex-1 basis-40 text-sm font-medium text-neutral-900 dark:text-white">
                {outcome.text}
                {outcome.ok ? null : <span className="block text-xs font-normal text-neutral-600 dark:text-neutral-400">Nothing was changed.</span>}
            </p>
            {outcome.link ? (
                <Button asChild size="sm" variant="outline" className="h-8 max-w-full cursor-pointer gap-1.5 text-xs">
                    <AppLink href={outcome.link.href}><ArrowUpRight className="h-3.5 w-3.5 shrink-0" /><span className="truncate">{outcome.link.label}</span></AppLink>
                </Button>
            ) : null}
        </div>
    )
}

/**
 * The one line in the chat for a card. Open and answerable: "Waiting for you on the right" with an Open button (on a
 * phone the card itself is drawn under it instead). Decided: the word and the answer. Open but the chat moved on: says so.
 */
export function CardPointer({ card, state, answer, stale, onOpen }: { card: KuraCard; state: KuraCardState; answer?: string; stale: boolean; onOpen?: () => void }) {
    const live = state === 'open' && !stale
    return (
        <div className={cn('flex w-full min-w-0 items-center gap-2.5 rounded-2xl py-2 pl-4 pr-2 text-sm', live ? 'bg-boli-sky-wash' : 'bg-neutral-100 dark:bg-neutral-800/60')}>
            {live ? <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-boli-sky dark:bg-boli-sky-dark" />
                : state === 'open' || state === 'cancelled' ? <Minus className="h-3.5 w-3.5 shrink-0 text-neutral-500" />
                : <Check className="h-3.5 w-3.5 shrink-0 text-neutral-700 dark:text-neutral-300" />}
            <span className="min-w-0 flex-1 truncate text-neutral-700 dark:text-neutral-300">
                <span className="font-medium text-neutral-900 dark:text-neutral-100">{cardStateWord(state, stale)}</span>
                {' - '}{card.title}{answer && !live ? ` - ${answer}` : ''}
                {live && onOpen ? <span className="text-neutral-600 dark:text-neutral-400"> on the right</span> : null}
            </span>
            {live && onOpen ? (
                <Button type="button" size="sm" variant="ghost" onClick={onOpen} className="h-7 shrink-0 cursor-pointer gap-1 px-2 text-xs" data-sheet-keep-open>
                    <PanelRight className="h-3.5 w-3.5" /> Open
                </Button>
            ) : null}
        </div>
    )
}

export type PressFn = (cardId: string, choice: string, display: string) => void

/** The open card: a yes/no with the exact facts, or a question with its choices. */
export function KuraCardView({ card, busy, onPress }: { card: KuraCard; busy: boolean; onPress: PressFn }) {
    if (card.kind === 'question') {
        return (
            <div role="group" aria-label={card.title} className={cn(BOX, 'p-4')}>
                <p className="text-sm font-semibold text-neutral-900 dark:text-white">{card.title}</p>
                {card.prompt ? <p className="mt-1 text-xs leading-5 text-neutral-600 dark:text-neutral-400">{card.prompt}</p> : null}
                <div className="mt-3 flex min-w-0 flex-col gap-1.5">
                    {card.choices.map((c) => (
                        <Button
                            key={c.id}
                            type="button"
                            variant="outline"
                            disabled={busy}
                            onClick={() => onPress(card.id, c.id, c.label)}
                            className="h-auto min-h-9 w-full min-w-0 cursor-pointer justify-between gap-3 py-2 text-left text-sm font-normal"
                        >
                            <span className="min-w-0 truncate font-medium">{c.label}</span>
                            {c.sub ? <span className="shrink-0 text-xs text-neutral-600 dark:text-neutral-400">{c.sub}</span> : null}
                        </Button>
                    ))}
                </div>
                <p className="mt-3 text-xs text-neutral-600 dark:text-neutral-400">Or type your answer below.</p>
            </div>
        )
    }
    return (
        <div role="group" aria-label={card.title} className={cn(BOX, 'p-4')}>
            <p className="text-sm font-semibold text-neutral-900 dark:text-white">{card.title}</p>
            {card.facts.length ? (
                <dl className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-1.5 text-sm">
                    {card.facts.map((f) => (
                        <div key={f.label} className="contents">
                            <dt className="text-neutral-600 dark:text-neutral-400">{f.label}</dt>
                            <dd className="min-w-0 whitespace-pre-wrap break-words font-medium text-neutral-900 dark:text-neutral-100">{f.value}</dd>
                        </div>
                    ))}
                </dl>
            ) : null}
            {card.summary ? <p className="mt-2.5 text-xs leading-5 text-neutral-600 dark:text-neutral-400">{card.summary}</p> : null}
            {card.form ? (
                // A form card (move a booking): its yes carries the picked time, so a typed yes does not count.
                <>
                    <TimeForm card={card} busy={busy} onPress={onPress} />
                    <p className="mt-3 text-xs text-neutral-600 dark:text-neutral-400">Nothing changes until you press <span className={SKY_TEXT}>{card.confirmLabel}</span>.</p>
                </>
            ) : <>
            <div className="mt-4 flex flex-wrap items-center gap-2">
                {/* Boli: crimson only for the logo dot and real errors (apps/main/CLAUDE.md) - a cancel is said in words, not red. */}
                <Button type="button" size="sm" variant="default" disabled={busy} className="cursor-pointer" onClick={() => onPress(card.id, 'confirm', card.confirmLabel)}>
                    {card.confirmLabel}
                </Button>
                <Button type="button" size="sm" variant="ghost" disabled={busy} className="cursor-pointer" onClick={() => onPress(card.id, 'cancel', card.cancelLabel ?? 'Not now')}>
                    {card.cancelLabel ?? 'Not now'}
                </Button>
            </div>
            <p className="mt-3 text-xs text-neutral-600 dark:text-neutral-400">Nothing changes until you press <span className={SKY_TEXT}>{card.confirmLabel}</span>. Typing yes works too.</p>
            </>}
        </div>
    )
}

/** The column's panel for the open card (wide screens): above the tabs, gone once it is answered. */
export function CardPanel({ card, busy, onPress }: { card: KuraCard; busy: boolean; onPress: PressFn }) {
    return (
        <div className="shrink-0 border-b border-neutral-200 dark:border-neutral-800" data-sheet-keep-open>
            <ScrollArea orientation="vertical" viewportClassName="max-h-[60dvh]">
                <div className="min-w-0 p-3">
                    <p className="mb-2 px-1 text-xs font-medium text-neutral-600 dark:text-neutral-400">Waiting for you</p>
                    <KuraCardView card={card} busy={busy} onPress={onPress} />
                </div>
            </ScrollArea>
        </div>
    )
}
