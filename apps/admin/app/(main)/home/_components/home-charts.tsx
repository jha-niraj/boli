"use client"

import * as React from "react"
import { Bar, BarChart, CartesianGrid, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts"
import { ChartEmpty } from "@repo/ui/components/charts/chart-empty"
import { SplitBarChart, TrendLineChart } from "@repo/ui/components/charts/panel-charts"
import { ResponsiveChart } from "@repo/ui/components/ui/responsive-chart"
import { CHART_AXIS_PROPS, CHART_BAR_CURSOR, CHART_GRID_PROPS, CHART_MONO, CHART_STATUS, seriesColor } from "@repo/ui/lib/chart-theme"
import { SKY } from "@repo/brand/sky"
import { formatCredits, MICRO_PER_CREDIT } from "@repo/boli"
import { dayLabel, fmtNumber } from "@/components/admin-format"
import type { ActivityDay, HomeDay, RatingCounts } from "@/lib/home-data"

/*
 * Home's two charts (plan/admin/jawaf/admin-v1.md "Admin Home"), 30 Nepal days each, one metric per chart in its real
 * unit. Sign-ups: the shared trend line. Credits spent: stacked bars Kura (neutral ink) / API (the sky accent) / Jawaf
 * (a pale sky), like apps/main's SpendChart. Charts sit in a parent with a set height (ResponsiveChart).
 */

export function SignupsChart({ days, height = 220 }: { days: HomeDay[]; height?: number }) {
    const points = React.useMemo(() => days.map((d) => ({ label: dayLabel(d.day), value: d.signups })), [days])
    return <TrendLineChart points={points} name="New users" height={height} emptyMessage="No one signed up in the last 30 days" keepLastLabel />
}

type Row = { day: string; label: string; kura: number; api: number; jawaf: number; kuraMicro: number; apiMicro: number; jawafMicro: number }

const JAWAF_FILL = "#a9c6e8"

function axisCredits(v: number): string {
    if (v === 0) return "0"
    if (v < 10) return v.toFixed(2)
    return Math.round(v).toLocaleString("en-US")
}

function SpendTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: Row }> }) {
    const row = payload?.[0]?.payload
    if (!active || !row) return null
    return (
        <div className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs shadow-md dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-medium text-neutral-900 dark:text-white">{dayLabel(row.day)}</p>
            <p className="mt-1 flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300"><span className="h-2 w-2 rounded-sm bg-neutral-500" /> Kura {formatCredits(row.kuraMicro)}</p>
            <p className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300"><span className="h-2 w-2 rounded-sm bg-boli-sky" /> API {formatCredits(row.apiMicro)}</p>
            <p className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300"><span className="h-2 w-2 rounded-sm" style={{ background: JAWAF_FILL }} /> Jawaf {formatCredits(row.jawafMicro)}</p>
        </div>
    )
}

/** Takes Home's days or the financial report's (lib/money-data.ts SpendDay): only the day and the three spends are read. */
export function SpendChart({ days, height = 220 }: { days: Pick<HomeDay, "day" | "kuraMicro" | "apiMicro" | "jawafMicro">[]; height?: number }) {
    const rows: Row[] = React.useMemo(() => days.map((d) => ({
        day: d.day,
        label: dayLabel(d.day),
        kura: d.kuraMicro / MICRO_PER_CREDIT,
        api: d.apiMicro / MICRO_PER_CREDIT,
        jawaf: d.jawafMicro / MICRO_PER_CREDIT,
        kuraMicro: d.kuraMicro,
        apiMicro: d.apiMicro,
        jawafMicro: d.jawafMicro,
    })), [days])
    const total = rows.reduce((t, r) => t + r.kuraMicro + r.apiMicro + r.jawafMicro, 0)
    if (total === 0) return <ChartEmpty message="No credits spent in the last 30 days" height={height} />

    return (
        <div className="min-w-0">
            <div className="min-w-0 dark:[&_.boli-api-bar_path]:fill-boli-sky-dark" style={{ height }}>
                <ResponsiveChart>
                    <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: -8 }}>
                        <CartesianGrid {...CHART_GRID_PROPS} />
                        <XAxis dataKey="label" {...CHART_AXIS_PROPS} interval="equidistantPreserveEnd" minTickGap={8} />
                        <YAxis {...CHART_AXIS_PROPS} width={48} tickFormatter={axisCredits} />
                        <Tooltip cursor={CHART_BAR_CURSOR} content={<SpendTooltip />} />
                        <Bar dataKey="kura" name="Kura" stackId="spend" fill={CHART_MONO.mark} maxBarSize={18} isAnimationActive={false} />
                        <Bar dataKey="api" name="API" stackId="spend" fill={SKY.fill} className="boli-api-bar" maxBarSize={18} isAnimationActive={false} />
                        <Bar dataKey="jawaf" name="Jawaf" stackId="spend" fill={JAWAF_FILL} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                    </BarChart>
                </ResponsiveChart>
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs text-neutral-600 dark:text-neutral-300">
                <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-neutral-500" />Kura</li>
                <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm bg-boli-sky" />API</li>
                <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: JAWAF_FILL }} />Jawaf</li>
                <li className="text-neutral-500">{formatCredits(total)} credits in 30 days, Nepal time</li>
            </ul>
        </div>
    )
}

/** "12 sign-ups in 30 days" for the chart panel's hint. */
export function signupsHint(days: HomeDay[]): string {
    const n = days.reduce((t, d) => t + d.signups, 0)
    return `${fmtNumber(n)} in the last 30 days, Nepal time`
}

/*
 * Kura and Jawaf activity (plan/repo/polish/staging-polish-jawaf-live.md task 6), 30 Nepal days, zero days filled. Two
 * series share a chart only when they share a unit (messages and people are both counts; the two medians are both
 * seconds). A median with no request that day is a gap, never a zero.
 */

/** The second series' ink: darker than the bars' mark so two lines read apart in both themes. */
const INK = "#525252"

type LineRow = { day: string; label: string } & Record<string, number | null | string>
type LineSeries = { key: string; name: string; color: string }

function LinesTooltip({ active, payload, series, format }: {
    active?: boolean
    payload?: ReadonlyArray<{ payload?: LineRow }>
    series: LineSeries[]
    format: (v: number) => string
}) {
    const row = payload?.[0]?.payload
    if (!active || !row) return null
    return (
        <div className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs shadow-md dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-medium text-neutral-900 dark:text-white">{dayLabel(row.day)}</p>
            {series.map((s) => {
                const v = row[s.key]
                return (
                    <p key={s.key} className="mt-1 flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300">
                        <span className="h-2 w-2 rounded-sm" style={{ background: s.color }} /> {s.name} {typeof v === "number" ? format(v) : "no requests"}
                    </p>
                )
            })}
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

/** One to two lines per day in the same unit; nulls are gaps. */
function DayLines({ rows, series, format, axis, height, note }: {
    rows: LineRow[]
    series: LineSeries[]
    format: (v: number) => string
    axis: (v: number) => string
    height: number
    note?: string
}) {
    return (
        <div className="min-w-0">
            <div className="min-w-0" style={{ height }}>
                <ResponsiveChart>
                    <LineChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: -8 }}>
                        <CartesianGrid {...CHART_GRID_PROPS} />
                        <XAxis dataKey="label" {...CHART_AXIS_PROPS} interval="equidistantPreserveEnd" minTickGap={8} />
                        <YAxis {...CHART_AXIS_PROPS} width={44} allowDecimals={false} tickFormatter={axis} />
                        <Tooltip cursor={{ stroke: CHART_MONO.mark, strokeDasharray: "3 3" }} content={<LinesTooltip series={series} format={format} />} />
                        {series.map((s) => (
                            <Line key={s.key} type="monotone" dataKey={s.key} name={s.name} stroke={s.color} strokeWidth={2}
                                // A day with gaps on both sides has no segment to draw, so it shows as a dot (sparse series like speed).
                                dot={(p: { cx?: number; cy?: number; index: number; key?: React.Key | null }) => {
                                    const v = (i: number) => rows[i]?.[s.key]
                                    const lone = v(p.index) != null && v(p.index - 1) == null && v(p.index + 1) == null
                                    return lone && p.cx != null && p.cy != null
                                        ? <circle key={String(p.key ?? p.index)} cx={p.cx} cy={p.cy} r={3} fill={s.color} />
                                        : <g key={String(p.key ?? p.index)} />
                                }}
                                activeDot={{ r: 3.5, fill: s.color, stroke: "none" }} connectNulls={false} isAnimationActive={false} />
                        ))}
                    </LineChart>
                </ResponsiveChart>
            </div>
            <Legend items={series} note={note} />
        </div>
    )
}

const count = (v: number) => fmtNumber(v)
const seconds = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} s`)
const secondsAxis = (ms: number) => (ms === 0 ? "0" : `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)}s`)

/** Kura: messages people sent and the people who sent them, per day (both counts, one chart). */
export function KuraActivityChart({ days, height = 220 }: { days: ActivityDay[]; height?: number }) {
    const rows = React.useMemo<LineRow[]>(() => days.map((d) => ({ day: d.day, label: dayLabel(d.day), messages: d.kuraMessages, people: d.kuraPeople })), [days])
    const messages = days.reduce((t, d) => t + d.kuraMessages, 0)
    if (messages === 0) return <ChartEmpty kind="line" message="No one chatted with Kura in the last 30 days" height={height} />
    return (
        <DayLines
            rows={rows}
            series={[{ key: "messages", name: "Messages", color: INK }, { key: "people", name: "People who chatted", color: SKY.fill }]}
            format={count}
            axis={count}
            height={height}
            note={`${fmtNumber(messages)} messages in 30 days`}
        />
    )
}

type AnswerRow = { day: string; label: string; answered: number; notFound: number }

function AnswersTooltip({ active, payload }: { active?: boolean; payload?: ReadonlyArray<{ payload?: AnswerRow }> }) {
    const row = payload?.[0]?.payload
    if (!active || !row) return null
    return (
        <div className="rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs shadow-md dark:border-neutral-800 dark:bg-neutral-900">
            <p className="font-medium text-neutral-900 dark:text-white">{dayLabel(row.day)}</p>
            <p className="mt-1 flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300"><span className="h-2 w-2 rounded-sm" style={{ background: CHART_MONO.mark }} /> Answered {fmtNumber(row.answered)}</p>
            <p className="flex items-center gap-1.5 text-neutral-700 dark:text-neutral-300"><span className="h-2 w-2 rounded-sm" style={{ background: seriesColor(0) }} /> Not found {fmtNumber(row.notFound)}</p>
        </div>
    )
}

/** Jawaf replies per day, answered vs not found, stacked. Not found is the datum to watch, so it carries the colour. */
export function JawafAnswersChart({ days, height = 220 }: { days: ActivityDay[]; height?: number }) {
    const rows = React.useMemo<AnswerRow[]>(() => days.map((d) => ({ day: d.day, label: dayLabel(d.day), answered: d.jawafAnswered, notFound: d.jawafNotFound })), [days])
    const answered = days.reduce((t, d) => t + d.jawafAnswered, 0)
    const notFound = days.reduce((t, d) => t + d.jawafNotFound, 0)
    if (answered + notFound === 0) return <ChartEmpty message="Jawaf answered no questions in the last 30 days" height={height} />
    const share = Math.round((answered / (answered + notFound)) * 100)
    return (
        <div className="min-w-0">
            <div className="min-w-0" style={{ height }}>
                <ResponsiveChart>
                    <BarChart data={rows} margin={{ top: 4, right: 4, bottom: 0, left: -8 }}>
                        <CartesianGrid {...CHART_GRID_PROPS} />
                        <XAxis dataKey="label" {...CHART_AXIS_PROPS} interval="equidistantPreserveEnd" minTickGap={8} />
                        <YAxis {...CHART_AXIS_PROPS} width={44} allowDecimals={false} tickFormatter={count} />
                        <Tooltip cursor={CHART_BAR_CURSOR} content={<AnswersTooltip />} />
                        <Bar dataKey="answered" name="Answered" stackId="replies" fill={CHART_MONO.mark} maxBarSize={18} isAnimationActive={false} />
                        <Bar dataKey="notFound" name="Not found" stackId="replies" fill={seriesColor(0)} radius={[3, 3, 0, 0]} maxBarSize={18} isAnimationActive={false} />
                    </BarChart>
                </ResponsiveChart>
            </div>
            <Legend
                items={[{ name: "Answered", color: CHART_MONO.mark }, { name: "Not found", color: seriesColor(0) }]}
                note={`${share}% answered of ${fmtNumber(answered + notFound)} replies`}
            />
        </div>
    )
}

/** Jawaf conversations started per day, beside the ones that left a contact (both counts). */
export function JawafConversationsChart({ days, height = 220 }: { days: ActivityDay[]; height?: number }) {
    const bars = React.useMemo(() => days.map((d) => ({ label: dayLabel(d.day), a: d.jawafConversations, b: d.jawafContacts })), [days])
    return (
        <SplitBarChart
            bars={bars}
            first="Conversations"
            second="Contact left"
            height={height}
            emptyMessage="No Jawaf conversations in the last 30 days"
        />
    )
}

/** Median reply time per day: Kura and the API together, and Jawaf (both seconds). Thumbs under it. */
export function SpeedChart({ days, kuraRatings, jawafRatings, showKura, showJawaf, height = 220 }: {
    days: ActivityDay[]
    kuraRatings: RatingCounts | null
    jawafRatings: RatingCounts | null
    showKura: boolean
    showJawaf: boolean
    height?: number
}) {
    const rows = React.useMemo<LineRow[]>(() => days.map((d) => ({ day: d.day, label: dayLabel(d.day), inference: d.inferenceP50Ms, jawaf: d.jawafP50Ms })), [days])
    const series: LineSeries[] = []
    if (showKura) series.push({ key: "inference", name: "Kura and API", color: INK })
    if (showJawaf) series.push({ key: "jawaf", name: "Jawaf", color: SKY.fill })
    const any = days.some((d) => (showKura && d.inferenceP50Ms !== null) || (showJawaf && d.jawafP50Ms !== null))
    return (
        <div className="flex min-w-0 flex-col gap-3">
            {any ? (
                <DayLines rows={rows} series={series} format={seconds} axis={secondsAxis} height={height} note="Median per day" />
            ) : (
                <ChartEmpty kind="line" message="No model replies timed in the last 30 days" height={height} />
            )}
            <div className="flex min-w-0 flex-col gap-2 border-t border-neutral-100 pt-3 dark:border-neutral-800">
                {kuraRatings ? <RatingBar label="Kura ratings" counts={kuraRatings} /> : null}
                {jawafRatings ? <RatingBar label="Jawaf ratings" counts={jawafRatings} /> : null}
            </div>
        </div>
    )
}

/** Thumbs up vs down as one split bar; nobody rated = says so (no data is not 0%). */
function RatingBar({ label, counts }: { label: string; counts: RatingCounts }) {
    const total = counts.up + counts.down
    const upPct = total > 0 ? Math.round((counts.up / total) * 100) : 0
    return (
        <div className="min-w-0">
            <div className="flex min-w-0 items-baseline justify-between gap-2 text-xs">
                <span className="truncate font-medium text-neutral-800 dark:text-neutral-200">{label}</span>
                <span className="shrink-0 tabular-nums text-neutral-600 dark:text-neutral-400">
                    {total > 0 ? `${upPct}% helpful - ${fmtNumber(counts.up)} up, ${fmtNumber(counts.down)} down` : "No ratings yet"}
                </span>
            </div>
            {total > 0 ? (
                <div className="mt-1.5 flex h-1.5 min-w-0 overflow-hidden rounded-full bg-neutral-100 dark:bg-neutral-800" aria-hidden>
                    <span style={{ width: `${upPct}%`, background: CHART_STATUS.positive }} />
                    <span style={{ width: `${100 - upPct}%`, background: CHART_STATUS.negative }} />
                </div>
            ) : null}
        </div>
    )
}
