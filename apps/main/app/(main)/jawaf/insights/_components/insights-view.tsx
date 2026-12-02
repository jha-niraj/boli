"use client"

import * as React from "react"
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query"
import { CircleCheck, CircleHelp, Contact, MessagesSquare, ThumbsUp } from "lucide-react"
import { ChartPanel } from "@repo/ui/components/charts/panel-charts"
import { Button } from "@repo/ui/components/ui/button"
import { Page } from "@repo/ui/components/ui/page"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { StatBand, type StatBandItem } from "@repo/ui/components/ui/stat-band"
import { cn } from "@repo/ui/lib/utils"
import { getJawafInsights } from "@/actions/jawaf/insights.action"
import { JAWAF_CARD, unwrap } from "@/components/jawaf/keys"
import { QaSheet, type QaTarget } from "@/components/jawaf/qa-sheet"
import { StateBadge } from "@/components/jawaf/state-badge"
import type { JawafCan } from "@/lib/jawaf/current-bot"
import { formatDateTime } from "@/lib/platform-display"
import { JAWAF_INSIGHTS_WINDOWS, type JawafInsightsData, type JawafInsightsWindow, type JawafTopQuestion, type JawafUnansweredQuestion } from "@/types/jawaf-insights"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"
import { AnswersChart, BusyHoursChart, ConversationsChart, RatingsChart, ScriptMix } from "./insights-charts"

export const INSIGHTS_KEY = (botId: string, w: JawafInsightsWindow) => ["jawaf", "insights", botId, w] as const

const fmt = (n: number) => n.toLocaleString("en-US")
const times = (n: number) => (n === 1 ? "once" : `${fmt(n)} times`)

/**
 * Jawaf > Insights for the selected bot (plan/repo/polish/jawaf-complete-round.md task E). The window (7 / 30 / 90
 * Nepal days) is the header's tabs, kept in `?w=` with replaceState; a new window reads through a URL-keyed query and
 * the old figures stay, dimmed, until it lands. Visitors only - Playground tests never count.
 */
export function InsightsView({ botId, initialData, can }: { botId: string; initialData: JawafInsightsData; can: JawafCan }) {
    const copy = JAWAF_PAGES.insights
    const queryClient = useQueryClient()
    const [w, setW] = React.useState<JawafInsightsWindow>(initialData.windowDays)
    const [qaTarget, setQaTarget] = React.useState<QaTarget | null>(null)
    const [qaOpen, setQaOpen] = React.useState(false)

    const query = useQuery({
        queryKey: INSIGHTS_KEY(botId, w),
        queryFn: async () => unwrap(await getJawafInsights({ botId, windowDays: w }), "Insights could not be read."),
        initialData: w === initialData.windowDays ? initialData : undefined,
        placeholderData: keepPreviousData,
    })
    const data = query.data ?? initialData
    const dimmed = query.isPlaceholderData

    React.useEffect(() => {
        const url = new URL(globalThis.location.href)
        url.searchParams.set("w", String(w))
        globalThis.history.replaceState(globalThis.history.state, "", url.toString())
    }, [w])

    const t = data.totals
    const days = data.windowDays
    const answeredPct = t.replies ? Math.round((t.answered / t.replies) * 100) : null
    const ratings = t.thumbsUp + t.thumbsDown
    const upPct = ratings ? Math.round((t.thumbsUp / ratings) * 100) : null
    const band: StatBandItem[] = [
        { key: "conversations", icon: MessagesSquare, label: "Conversations", value: fmt(t.conversations), hint: `last ${days} days` },
        { key: "answered", icon: CircleCheck, label: "Answered", value: answeredPct === null ? "No replies yet" : `${answeredPct}%`, hint: answeredPct === null ? undefined : `of ${fmt(t.replies)} replies`, progress: answeredPct ?? undefined },
        { key: "notfound", icon: CircleHelp, label: "Not found", value: fmt(t.notFound), hint: "replies", tone: t.notFound ? "amber" : undefined },
        { key: "thumbs", icon: ThumbsUp, label: "Thumbs up", value: upPct === null ? "No ratings yet" : `${upPct}%`, hint: upPct === null ? undefined : `of ${fmt(ratings)} ratings` },
        { key: "contacts", icon: Contact, label: "Contacts left", value: fmt(t.contacts), hint: `last ${days} days` },
    ]

    const addAnswer = (q: JawafUnansweredQuestion) => {
        setQaTarget({ mode: "fix", question: q.question, answer: "", messageId: q.messageId })
        setQaOpen(true)
    }
    const hint = `Last ${days} days, Nepal time, visitors only`

    return (
        <Page
            title={copy.title}
            description={copy.description}
            tabs={JAWAF_INSIGHTS_WINDOWS.map((d) => ({ value: String(d), label: `${d} days` }))}
            tab={String(w)}
            onTabChange={(v) => { const n = Number(v); if (n === 7 || n === 30 || n === 90) setW(n) }}
        >
            {query.isError ? <p className="text-xs text-neutral-600 dark:text-neutral-400">These figures could not be refreshed. The ones below are the last loaded.</p> : null}
            <div className={cn("flex min-w-0 flex-col gap-4 transition-opacity", dimmed && "opacity-60")}>
                <StatBand items={band} />

                <div className="grid min-w-0 gap-3 lg:grid-cols-2">
                    <TopQuestions rows={data.topQuestions} days={days} />
                    <Unanswered rows={data.unanswered} days={days} canAnswer={can.answer} onAdd={addAnswer} />
                </div>

                <div className="grid min-w-0 gap-3 lg:grid-cols-2">
                    <ChartPanel title="Conversations per day" hint={hint}><ConversationsChart days={data.days} windowDays={days} /></ChartPanel>
                    <ChartPanel title="Answered and not found" hint={`Replies per day, ${hint.toLowerCase()}`}><AnswersChart days={data.days} windowDays={days} /></ChartPanel>
                    <ChartPanel title="Ratings" hint={`Thumbs up and down per day, ${hint.toLowerCase()}`}><RatingsChart days={data.days} windowDays={days} /></ChartPanel>
                    <ChartPanel title="How visitors write" hint={`Script of ${fmt(t.questions)} questions, last ${days} days`}><ScriptMix scripts={data.scripts} windowDays={days} /></ChartPanel>
                    <ChartPanel title="Busy hours" hint={`Questions by hour of the day, ${hint.toLowerCase()}`} className="lg:col-span-2"><BusyHoursChart hours={data.hours} windowDays={days} /></ChartPanel>
                </div>
            </div>
            <QaSheet
                botId={botId}
                target={qaTarget}
                open={qaOpen}
                onOpenChange={setQaOpen}
                onExitComplete={() => {
                    setQaTarget(null)
                    // "Answer added" shows on the row once the sheet saved.
                    queryClient.invalidateQueries({ queryKey: ["jawaf", "insights", botId] }).catch(() => undefined)
                }}
                canEdit={can.answer}
            />
        </Page>
    )
}

function ListCard({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
    return (
        <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col")} data-sheet-keep-open="">
            <div className="min-w-0 px-4 pb-2 pt-4">
                <h2 className="truncate text-base font-semibold text-neutral-900 dark:text-white">{title}</h2>
                <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">{hint}</p>
            </div>
            {children}
        </section>
    )
}

function EmptyLine({ children }: { children: React.ReactNode }) {
    return <p className="px-4 pb-5 pt-2 text-sm text-neutral-600 dark:text-neutral-400">{children}</p>
}

function TopQuestions({ rows, days }: { rows: JawafTopQuestion[]; days: number }) {
    return (
        <ListCard title="Top questions" hint={`Asked most in the last ${days} days, the same wording grouped`}>
            {rows.length === 0 ? <EmptyLine>No visitor asked a question in the last {days} days.</EmptyLine> : (
                <ScrollArea orientation="vertical" className="min-w-0" viewportClassName="max-h-[28rem]">
                    <ol className="divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                        {rows.map((r) => {
                            const pct = r.replies ? Math.round((r.answered / r.replies) * 100) : null
                            return (
                                <li key={r.key} className="flex min-w-0 items-center gap-3 px-4 py-2.5">
                                    <div className="min-w-0 flex-1">
                                        <p className="truncate text-sm text-neutral-900 dark:text-white" title={r.question}>{r.question}</p>
                                        <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">Asked {times(r.asked)}</p>
                                    </div>
                                    <span className={cn("shrink-0 text-xs tabular-nums", pct !== null && pct < 100 ? "text-amber-700 dark:text-amber-400" : "text-neutral-600 dark:text-neutral-400")}>
                                        {pct === null ? "No reply yet" : `${pct}% answered`}
                                    </span>
                                </li>
                            )
                        })}
                    </ol>
                </ScrollArea>
            )}
        </ListCard>
    )
}

function Unanswered({ rows, days, canAnswer, onAdd }: { rows: JawafUnansweredQuestion[]; days: number; canAnswer: boolean; onAdd: (q: JawafUnansweredQuestion) => void }) {
    return (
        <ListCard title="Questions it could not answer" hint={`Newest first, last ${days} days - add an answer and the bot uses it at once`}>
            {rows.length === 0 ? <EmptyLine>Every visitor question in the last {days} days got an answer.</EmptyLine> : (
                <ScrollArea orientation="vertical" className="min-w-0" viewportClassName="max-h-[28rem]">
                    <ul className="divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                        {rows.map((r) => (
                            <li key={r.key} className="flex min-w-0 items-center gap-3 px-4 py-2.5">
                                <div className="min-w-0 flex-1">
                                    <p className="truncate text-sm text-neutral-900 dark:text-white" title={r.question}>{r.question}</p>
                                    <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">Asked {times(r.asked)}, last {formatDateTime(r.lastAskedAt)}</p>
                                </div>
                                {r.answerAdded ? (
                                    <StateBadge dot="neutral">Answer added</StateBadge>
                                ) : canAnswer ? (
                                    <Button size="sm" variant="outline" className="shrink-0 cursor-pointer" data-sheet-keep-open="" onClick={() => onAdd(r)}>Add an answer</Button>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </ScrollArea>
            )}
        </ListCard>
    )
}
