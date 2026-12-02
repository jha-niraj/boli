"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts"
import { ChartEmpty } from "@repo/ui/components/charts/chart-empty"
import { CategoryBarChart, SplitBarChart } from "@repo/ui/components/charts/panel-charts"
import { ResponsiveChart } from "@repo/ui/components/ui/responsive-chart"
import { CHART_AXIS_PROPS, CHART_BAR_CURSOR, CHART_GRID_PROPS, CHART_MONO, CHART_STATUS, seriesColor } from "@repo/ui/lib/chart-theme"
import { JAWAF_SCRIPT_LABELS } from "@repo/boli/jawaf"
import { shortDay } from "@/lib/format"
import type { JawafInsightsDay, JawafScriptCount } from "@/types/jawaf-insights"
import { CHART_HEIGHT } from "./insights-consts"

/*
 * Insights' charts (plan/repo/polish/jawaf-complete-round.md task E), one metric per chart in its real unit, Nepal
 * days, visitors only. Built like apps/admin's Home charts (not imported across apps): neutral ink, colour only on the
 * datum to watch (not found, thumbs down). Every chart sits in a parent with a set height.
 */


const fmt = (n: number) => n.toLocaleString("en-US")

type StackRow = { day: string; label: string; a: number; b: number }

function StackTooltip({ active, payload, first, second, firstColor, secondColor }: {
    active?: boolean
    payload?: ReadonlyArray<{ payload?: StackRow }>
    first: string
    second: string
    firstColor: string
    secondColor: string
}) {
    const row = payload?.[0]?.payload
    if (!active || !row) return null
    return (
        <div className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs shadow-md dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-medium text-neutral-900 dark:text-white">{shortDay(row.day)}</p>
            <p className="mt-1 flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300"><span className="h-2 w-2 rounded-sm" style={{ background: firstColor }} /> {first} {fmt(row.a)}</p>
            <p className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300"><span className="h-2 w-2 rounded-sm" style={{ background: secondColor }} /> {second} {fmt(row.b)}</p>
        </div>
    )
}

function Legend({ items, note }: { items: { name: string; color: string }[]; note?: string }) {
    return (
        <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-600 dark:text-neutral-300">
            {items.map((i) => (
                <li key={i.name} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: i.color }} />{i.name}</li>
            ))}
            {note ? <li className="text-neutral-500">{note}</li> : null}
        </ul>
    )
}

/** Two counts of the same unit stacked per day. */
function DayStack({ rows, first, second, firstColor, secondColor, note, height }: {
    rows: StackRow[]
    first: string
    second: string
    firstColor: string
    secondColor: string
    note?: string
    height: number
}) {
    return (
        <div className="min-w-0">
            <div className="min-w-0" style={{ height }}>
                <ResponsiveChart>
                    <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: -8 }}>
                        <CartesianGrid {...CHART_GRID_PROPS} />
                        <XAxis dataKey="label" {...CHART_AXIS_PROPS} interval="equidistantPreserveEnd" minTickGap={8} />
                        <YAxis {...CHART_AXIS_PROPS} width={44} allowDecimals={false} tickFormatter={fmt} />
                        <Tooltip cursor={CHART_BAR_CURSOR} content={<StackTooltip first={first} second={second} firstColor={firstColor} secondColor={secondColor} />} />
                        <Bar dataKey="a" name={first} stackId="s" fill={firstColor} maxBarSize={18} isAnimationActive={false} />
                        <Bar dataKey="b" name={second} stackId="s" fill={secondColor} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                    </BarChart>
                </ResponsiveChart>
            </div>
            <Legend items={[{ name: first, color: firstColor }, { name: second, color: secondColor }]} note={note} />
        </div>
    )
}

/** Conversations started per day beside the contacts left (both counts). */
export function ConversationsChart({ days, windowDays }: { days: JawafInsightsDay[]; windowDays: number }) {
    const bars = React.useMemo(() => days.map((d) => ({ label: shortDay(d.day), a: d.conversations, b: d.contacts })), [days])
    return (
        <SplitBarChart bars={bars} first="Conversations" second="Contacts left" height={CHART_HEIGHT}
            emptyMessage={`No visitor conversations in the last ${windowDays} days`} />
    )
}

/** Replies per day, answered vs not found, stacked. Not found carries the colour. */
export function AnswersChart({ days, windowDays }: { days: JawafInsightsDay[]; windowDays: number }) {
    const rows = React.useMemo<StackRow[]>(() => days.map((d) => ({ day: d.day, label: shortDay(d.day), a: d.answered, b: d.notFound })), [days])
    const answered = days.reduce((t, d) => t + d.answered, 0)
    const notFound = days.reduce((t, d) => t + d.notFound, 0)
    if (answered + notFound === 0) return <ChartEmpty message={`No replies to visitors in the last ${windowDays} days`} height={CHART_HEIGHT} />
    return (
        <DayStack rows={rows} first="Answered" second="Not found" firstColor={CHART_MONO.mark} secondColor={seriesColor(0)} height={CHART_HEIGHT}
            note={`${Math.round((answered / (answered + notFound)) * 100)}% answered of ${fmt(answered + notFound)} replies`} />
    )
}

/** Thumbs up vs down per day. Nobody rated = says so (no data is not 0%). */
export function RatingsChart({ days, windowDays }: { days: JawafInsightsDay[]; windowDays: number }) {
    const rows = React.useMemo<StackRow[]>(() => days.map((d) => ({ day: d.day, label: shortDay(d.day), a: d.thumbsUp, b: d.thumbsDown })), [days])
    const up = days.reduce((t, d) => t + d.thumbsUp, 0)
    const down = days.reduce((t, d) => t + d.thumbsDown, 0)
    if (up + down === 0) return <ChartEmpty message={`No visitor rated a reply in the last ${windowDays} days`} height={CHART_HEIGHT} />
    return (
        <DayStack rows={rows} first="Thumbs up" second="Thumbs down" firstColor={CHART_STATUS.positive} secondColor={CHART_STATUS.negative} height={CHART_HEIGHT}
            note={`${Math.round((up / (up + down)) * 100)}% helpful of ${fmt(up + down)} ratings`} />
    )
}

/** Which script visitors write in: one row per script with its share (a split is clearer as bars than as a pie). */
export function ScriptMix({ scripts, windowDays }: { scripts: JawafScriptCount[]; windowDays: number }) {
    const total = scripts.reduce((t, s) => t + s.count, 0)
    if (total === 0) return <ChartEmpty message={`No visitor questions in the last ${windowDays} days`} height={CHART_HEIGHT} />
    const max = Math.max(...scripts.map((s) => s.count))
    const rows = scripts.filter((s) => s.script !== null || s.count > 0)
    return (
        <ul className="flex min-w-0 flex-col justify-center gap-3" style={{ height: CHART_HEIGHT }}>
            {rows.map((s) => {
                const pct = Math.round((s.count / total) * 100)
                const top = s.count === max && s.count > 0
                return (
                    <li key={s.script ?? "unknown"} className="min-w-0">
                        <div className="flex min-w-0 items-baseline justify-between gap-2 text-xs">
                            <span className="truncate text-neutral-800 dark:text-neutral-200">{s.script ? JAWAF_SCRIPT_LABELS[s.script] : "Not detected"}</span>
                            <span className="shrink-0 tabular-nums text-neutral-600 dark:text-neutral-400">{s.count ? `${pct}% - ${fmt(s.count)}` : "None"}</span>
                        </div>
                        <div className="mt-1.5 h-2 min-w-0 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800" aria-hidden>
                            <span className={top ? "block h-full rounded-full bg-boli-sky dark:bg-boli-sky-dark" : "block h-full rounded-full bg-neutral-400 dark:bg-neutral-600"}
                                style={{ width: `${max ? (s.count / max) * 100 : 0}%` }} />
                        </div>
                    </li>
                )
            })}
        </ul>
    )
}

/** Questions per Nepal hour of the day; the busiest hour marked. */
export function BusyHoursChart({ hours, windowDays }: { hours: number[]; windowDays: number }) {
    const bars = React.useMemo(() => hours.map((n, h) => ({ label: String(h).padStart(2, "0"), value: n, note: `${String(h).padStart(2, "0")}:00 - ${String(h).padStart(2, "0")}:59` })), [hours])
    return (
        <CategoryBarChart bars={bars} height={CHART_HEIGHT} highlight="highest" name="Questions"
            emptyMessage={`No visitor questions in the last ${windowDays} days`} />
    )
}
