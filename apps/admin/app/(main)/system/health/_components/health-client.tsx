"use client"

import { useMutation, useQuery } from "@tanstack/react-query"
import { Activity, AlertTriangle, Boxes, Database, HeartPulse, ListTodo, Play, RefreshCw, TriangleAlert } from "lucide-react"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { Button } from "@repo/ui/components/ui/button"
import { ConfirmPopover } from "@repo/ui/components/ui/confirm-popover"
import { InlineNote } from "@repo/ui/components/ui/inline-note"
import { toast } from "@repo/ui/components/ui/toast"
import { Page } from "@repo/ui/components/ui/page"
import { RelativeTime } from "@repo/ui/components/ui/relative-time"
import { StatBand, type StatBandItem } from "@repo/ui/components/ui/stat-band"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/components/ui/table"
import { getHealthData } from "@/actions/home.action"
import { runScheduledJawafJob } from "@/actions/jawaf/scheduled.action"
import { useAdminAccess } from "@/context/admin-access-context"
import { fmtNumber, humanize } from "@/components/admin-format"
import { BoliEmpty } from "@/components/empty/boli-empty"
import { TableCard } from "@/components/table-card"
import type { HealthData, HealthModel } from "@/lib/health-data"
import { HEALTH_DESCRIPTION, HEALTH_TITLE } from "./health-skeleton"

const KEY = ["system", "health"] as const

/**
 * System > Health. The band is the state right now (the database, boli-chat, errors, jobs); the table lists Jawaf jobs that are stuck (queued over 15 minutes,
 * or running past their lease) or failed in the last 24 hours. "Check again" refetches; nothing here writes.
 * Below it, Scheduled jobs: Run now for the re-read sweep and the daily digest (staging has no crons; next-fixes 24).
 * Retry failed / Re-read now for one bot live on its health panel in All bots.
 */
export function HealthClient({ initial }: { initial: HealthData }) {
    const { data, refetch, isFetching } = useQuery({
        queryKey: KEY,
        initialData: initial,
        queryFn: async () => {
            // A refetch (Check again) re-reads the model without the engine's ~45s cache.
            const r = await getHealthData(true)
            if (!r.success) throw new Error(r.error)
            return r.data
        },
    })

    const items: StatBandItem[] = [
        {
            key: "db", icon: Database, label: "Database",
            value: data.database.ok ? "Healthy" : "Not reachable",
            hint: data.database.latencyMs !== null ? `${fmtNumber(data.database.latencyMs)} ms to answer` : undefined,
            tone: data.database.ok ? undefined : "rose",
        },
        modelItem(data.model),
        {
            key: "errors", icon: AlertTriangle, label: "Errors logged",
            value: data.errors ? fmtNumber(data.errors.last7) : "Not checked",
            hint: data.errors ? `last 7 days, ${fmtNumber(data.errors.allTime)} all time` : undefined,
            tone: data.errors && data.errors.last7 > 0 ? "amber" : undefined,
        },
    ]
    if (data.jobs) {
        items.push(
            { key: "running", icon: Activity, label: "Jobs running", value: fmtNumber(data.jobs.running), hint: `${fmtNumber(data.jobs.queued)} queued` },
            { key: "stuck", icon: TriangleAlert, label: "Stuck jobs", value: fmtNumber(data.jobs.stuck), hint: "queued 15+ min or past their lease", tone: data.jobs.stuck > 0 ? "amber" : undefined },
            { key: "failed", icon: ListTodo, label: "Failed jobs", value: fmtNumber(data.jobs.failed24h), hint: "last 24 hours", tone: data.jobs.failed24h > 0 ? "rose" : undefined },
        )
    }

    return (
        <Page
            title={HEALTH_TITLE}
            description={HEALTH_DESCRIPTION}
            icon={<HeartPulse />}
            actions={[{ key: "check", label: "Check again", icon: <RefreshCw className="h-3.5 w-3.5" />, variant: "outline", pending: isFetching, onClick: () => { void refetch() } }]}
        >
            <StatBand items={items} />
            {data.jobs ? (
                <section className="flex min-w-0 flex-col gap-2">
                    <div className="min-w-0">
                        <h2 className="text-base font-semibold text-neutral-900 dark:text-white">Jobs to look at</h2>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400">
                            Stuck and failed jobs, newest change first. Checked <RelativeTime value={data.checkedAt} />.
                        </p>
                    </div>
                    {data.jobs.recent.length === 0 ? (
                        <BoliEmpty kind="usage" framed title="Every job is moving" description="Nothing is stuck and nothing failed in the last 24 hours." />
                    ) : (
                        <TableCard minWidth="min-w-[46rem]">
                            <Table scroller="parent">
                                <TableHeader sticky>
                                    <TableRow>
                                        <TableHead>Bot</TableHead>
                                        <TableHead>Job</TableHead>
                                        <TableHead>State</TableHead>
                                        <TableHead>What went wrong</TableHead>
                                        <TableHead className="text-right">Last change</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {data.jobs.recent.map((j) => (
                                        <TableRow key={j.id} className="h-12">
                                            <TableCell className="max-w-[14rem] truncate text-sm text-neutral-900 dark:text-white">{j.botName}</TableCell>
                                            <TableCell className="text-sm text-neutral-700 dark:text-neutral-300">{humanize(j.kind)}</TableCell>
                                            <TableCell className="text-sm text-neutral-700 dark:text-neutral-300">{j.status === "failed" ? "Failed" : "Stuck"}</TableCell>
                                            <TableCell className="max-w-[20rem] truncate text-sm text-neutral-600 dark:text-neutral-400" title={j.error ?? undefined}>{j.error ?? "-"}</TableCell>
                                            <TableCell className="whitespace-nowrap text-right text-sm text-neutral-600 dark:text-neutral-400"><RelativeTime value={j.at} /></TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </TableCard>
                    )}
                </section>
            ) : null}
            {data.runner ? <ScheduledJobs runner={data.runner} /> : null}
        </Page>
    )
}

/** boli-chat: Answering with its time to answer, or Resting / Not set up / Not checked with why in the hint. */
function modelItem(m: HealthModel): StatBandItem {
    if (!m.checked) return { key: "model", icon: Boxes, label: "Model (boli-chat)", value: "Not checked", hint: m.note, tone: "amber" }
    if (m.state === "live") {
        return { key: "model", icon: Boxes, label: "Model (boli-chat)", value: "Answering", hint: m.ms !== null ? `${fmtNumber(m.ms)} ms to answer` : undefined }
    }
    if (m.state === "not_configured") return { key: "model", icon: Boxes, label: "Model (boli-chat)", value: "Not set up", hint: m.detail ?? undefined, tone: "rose" }
    return { key: "model", icon: Boxes, label: "Model (boli-chat)", value: "Resting", hint: m.detail ?? "not answering", tone: "rose" }
}

const SCHEDULED = [
    { name: "rereads" as const, title: "Re-read sweep", what: "Queues the 2-weekly re-read of every bot that is due (changed pages only), then restarts jobs nobody is moving. Production runs it hourly." },
    { name: "digest" as const, title: "Daily digest", what: "Collects each workspace's day (conversations, contacts, follow-ups due). Sends nothing yet. Production runs it at 08:00 Nepal time." },
]

/** Run now for the cron-started Jawaf Workflows (the same Workflow the production cron starts). Audited. */
function ScheduledJobs({ runner }: { runner: "workflow" | "local" }) {
    const { can } = useAdminAccess()
    const canWrite = can("jawaf", "write")
    const run = useMutation({
        mutationFn: async (name: "rereads" | "digest") => {
            const r = await runScheduledJawafJob(name)
            if (!r.success) throw new Error(r.error ?? "It could not be started")
            return name
        },
        onSuccess: (name) => toast.success(name === "rereads" ? "Re-read sweep started" : "Daily digest started"),
        onError: (e) => toast.error(e instanceof Error ? e.message : "It could not be started"),
    })
    return (
        <section className="flex min-w-0 flex-col gap-2">
            <div className="min-w-0">
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">Scheduled jobs</h2>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">Started by a cron in production only. Run one now to test it here.</p>
            </div>
            {runner === "local" ? (
                <InlineNote>Run now needs JOBS_RUNNER=workflow (the boli-jobs Worker). Here main&apos;s hourly cron jawaf-jobs runs the re-reads.</InlineNote>
            ) : null}
            <ul className="flex min-w-0 flex-col divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white dark:divide-neutral-800 dark:border-neutral-800 dark:bg-neutral-900">
                {SCHEDULED.map((j) => (
                    <li key={j.name} className="flex min-w-0 items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                            <p className="truncate text-sm text-neutral-900 dark:text-white">{j.title}</p>
                            <p className="text-xs text-neutral-600 dark:text-neutral-400">{j.what}</p>
                        </div>
                        {canWrite ? (
                            <ConfirmPopover
                                title={`Run the ${j.title.toLowerCase()} now?`}
                                description={j.name === "rereads" ? "Bots that are due start reading their changed pages." : "Nothing is emailed yet; it only counts."}
                                confirmLabel="Run now"
                                destructive={false}
                                disabled={runner !== "workflow" || run.isPending}
                                onConfirm={() => run.mutateAsync(j.name).then(() => undefined)}
                            >
                                <Button type="button" size="sm" variant="outline" className="cursor-pointer gap-1.5 rounded-xl" disabled={runner !== "workflow" || run.isPending}>
                                    {run.isPending && run.variables === j.name ? <InlineLoader size={14} label="Starting" /> : <Play className="h-3.5 w-3.5" />} Run now
                                </Button>
                            </ConfirmPopover>
                        ) : null}
                    </li>
                ))}
            </ul>
        </section>
    )
}
