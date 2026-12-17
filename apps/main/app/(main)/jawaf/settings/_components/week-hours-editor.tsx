"use client"

import { Plus, X } from "lucide-react"
import { Button } from "@repo/ui/components/ui/button"
import { Switch } from "@repo/ui/components/ui/switch"
import { TimePicker } from "@repo/ui/components/ui/time-picker"
import { cn } from "@repo/ui/lib/utils"
import { hhmmToMinutes, JAWAF_SPANS_PER_DAY } from "@/schemas/jawaf-booking-setup"
import type { JawafHoursDay, JawafHoursSpan } from "@/types/jawaf-settings"
import { WEEKDAYS } from "./settings-keys"

/** Seven days in order, closed. */
export const emptyWeek = (): JawafHoursDay[] => Array.from({ length: 7 }, (_, weekday) => ({ weekday, spans: [] }))

/** A new span for a day: after the last one, or 10:00 to 17:00. */
function nextSpan(spans: JawafHoursSpan[]): JawafHoursSpan {
    const last = spans[spans.length - 1]
    if (!last) return { open: "10:00", close: "17:00" }
    const start = Math.min(hhmmToMinutes(last.close) + 60, 22 * 60)
    const hh = (n: number) => `${String(Math.floor(n / 60)).padStart(2, "0")}:${String(n % 60).padStart(2, "0")}`
    return { open: hh(start), close: hh(Math.min(start + 120, 23 * 60 + 59)) }
}

/** The first problem in a week, in plain words (the server checks the same); null = fine. */
export function weekProblem(days: JawafHoursDay[]): string | null {
    for (const d of days) {
        const sorted = [...d.spans].sort((a, b) => hhmmToMinutes(a.open) - hhmmToMinutes(b.open))
        let lastClose = -1
        for (const s of sorted) {
            if (!s.open || !s.close) return `${WEEKDAYS[d.weekday]}: pick both times.`
            if (hhmmToMinutes(s.close) <= hhmmToMinutes(s.open)) return `${WEEKDAYS[d.weekday]}: the closing time must be after the opening time.`
            if (hhmmToMinutes(s.open) < lastClose) return `${WEEKDAYS[d.weekday]}: two opening times overlap.`
            lastClose = hhmmToMinutes(s.close)
        }
    }
    return null
}

/**
 * The weekly hours editor (the business's in Settings > Bookings, a person's or room's in their sheet): each day open
 * or closed, then its opening times (TimePicker, HH:mm), up to three a day for a break in between.
 */
export function WeekHoursEditor({ value, onChange, disabled, idPrefix }: {
    value: JawafHoursDay[]
    onChange: (next: JawafHoursDay[]) => void
    disabled?: boolean
    idPrefix: string
}) {
    const setDay = (weekday: number, spans: JawafHoursSpan[]) => onChange(value.map((d) => (d.weekday === weekday ? { ...d, spans } : d)))
    return (
        <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {value.map((d) => {
                const open = d.spans.length > 0
                return (
                    <li key={d.weekday} className="flex min-w-0 flex-col gap-2 py-2.5 sm:flex-row sm:items-start sm:gap-3">
                        <div className="flex min-w-0 items-center gap-3 sm:w-40 sm:shrink-0 sm:pt-2">
                            <Switch
                                id={`${idPrefix}-day-${d.weekday}`}
                                checked={open}
                                disabled={disabled}
                                onCheckedChange={(v) => setDay(d.weekday, v ? [nextSpan([])] : [])}
                                aria-label={`Open on ${WEEKDAYS[d.weekday]}`}
                            />
                            <label htmlFor={`${idPrefix}-day-${d.weekday}`} className="cursor-pointer text-sm text-neutral-900 dark:text-white">{WEEKDAYS[d.weekday]}</label>
                        </div>
                        {open ? (
                            <div className="flex min-w-0 flex-1 flex-col gap-2">
                                {d.spans.map((s, i) => (
                                    <div key={i} className="flex min-w-0 items-center gap-2">
                                        <TimePicker
                                            value={s.open}
                                            onChange={(v) => setDay(d.weekday, d.spans.map((x, j) => (j === i ? { ...x, open: v } : x)))}
                                            disabled={disabled}
                                            minuteStep={15}
                                            aria-label={`${WEEKDAYS[d.weekday]} opens`}
                                            className="min-w-0 flex-1"
                                        />
                                        <span className="shrink-0 text-xs text-neutral-600 dark:text-neutral-400">to</span>
                                        <TimePicker
                                            value={s.close}
                                            onChange={(v) => setDay(d.weekday, d.spans.map((x, j) => (j === i ? { ...x, close: v } : x)))}
                                            disabled={disabled}
                                            minuteStep={15}
                                            aria-label={`${WEEKDAYS[d.weekday]} closes`}
                                            className="min-w-0 flex-1"
                                        />
                                        {i > 0 && !disabled ? (
                                            <Button type="button" variant="ghost" size="icon" className="h-9 w-9 shrink-0 cursor-pointer rounded-full" aria-label="Remove these times" onClick={() => setDay(d.weekday, d.spans.filter((_, j) => j !== i))}>
                                                <X className="h-3.5 w-3.5" />
                                            </Button>
                                        ) : (
                                            <span aria-hidden className={cn("w-9 shrink-0", disabled && "hidden")} />
                                        )}
                                    </div>
                                ))}
                                {!disabled && d.spans.length < JAWAF_SPANS_PER_DAY ? (
                                    <Button type="button" variant="ghost" size="sm" className="w-fit cursor-pointer gap-1.5 text-xs" onClick={() => setDay(d.weekday, [...d.spans, nextSpan(d.spans)])}>
                                        <Plus className="h-3.5 w-3.5" /> Add more hours
                                    </Button>
                                ) : null}
                            </div>
                        ) : (
                            <p className="text-sm text-neutral-600 sm:pt-2 dark:text-neutral-400">Closed</p>
                        )}
                    </li>
                )
            })}
        </ul>
    )
}
