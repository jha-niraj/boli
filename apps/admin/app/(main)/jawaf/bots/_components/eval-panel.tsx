"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { FlaskConical } from "lucide-react"
import { Button } from "@repo/ui/components/ui/button"
import { InlineNote } from "@repo/ui/components/ui/inline-note"
import { Progress } from "@repo/ui/components/ui/progress"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { toast } from "@repo/ui/components/ui/toast"
import { getJawafEvalInfo, pollJawafEval, startJawafEval } from "@/actions/jawaf/bots.action"
import type { EvalJobView } from "@/types/jawaf"
import { Dot, fmtDate, SectionTitle } from "../../_components/jawaf-bits"

const pct = (a: number, b: number) => (b ? `${Math.round((100 * a) / b)}%` : "-")
const POLL_MS = 2_500
const isActive = (j: EvalJobView | null | undefined) => !!j && (j.status === "queued" || j.status === "running")

/**
 * The quality check: the question set of the bot's website (ml/jawaf-eval/questions) through THE answer engine, run as
 * a JOB (an `eval` jawaf_job: the JawafEvalWorkflow, or the bridge tick + main's cron locally) - closing the sheet no
 * longer stops it. This panel polls the row and shows progress and the results kept on it, so a reopened sheet shows
 * the last run. Scored like ml/jawaf-eval/run.mts: correct, correct refusals, right script, invented numbers (bars
 * >= 85%, >= 90%, >= 95%, 0 invented prices). No conversation rows, no charges. Replies are listed for demo bots only.
 */
export function EvalPanel({ botId, house, canWrite }: { botId: string; house: boolean; canWrite: boolean }) {
    const queryClient = useQueryClient()
    const infoKey = ["jawaf", "eval", botId] as const
    const info = useQuery({
        queryKey: infoKey,
        queryFn: async () => {
            const r = await getJawafEvalInfo(botId)
            if (!r.success) throw new Error(r.error ?? "Could not check")
            return r.data
        },
    })
    const jobId = info.data?.job?.id ?? null
    const poll = useQuery({
        queryKey: ["jawaf", "eval", botId, "job", jobId],
        enabled: !!jobId && isActive(info.data?.job),
        queryFn: async () => {
            const r = await pollJawafEval(jobId!)
            if (!r.success) throw new Error(r.error ?? "Could not read the check")
            return r.data
        },
        refetchInterval: (q) => (isActive(q.state.data ?? info.data?.job) ? POLL_MS : false),
        retry: 1,
    })
    const job: EvalJobView | null = (poll.data?.id === jobId ? poll.data : null) ?? info.data?.job ?? null
    const running = isActive(job)

    // When the polled job finishes, fold it back into the info query (the sheet's single source).
    const finished = poll.data && !isActive(poll.data) ? poll.data : null
    React.useEffect(() => {
        if (!finished) return
        queryClient.setQueryData(["jawaf", "eval", botId], (cur: typeof info.data) => (cur ? { ...cur, job: finished } : cur))
        if (finished.status === "failed" && finished.error) toast.error(finished.error)
    }, [finished, queryClient, botId])

    const start = useMutation({
        mutationFn: async () => {
            const r = await startJawafEval(botId)
            if (!r.success) throw new Error(r.error ?? "The check could not be started")
            return r.data
        },
        onSuccess: (j) => { queryClient.setQueryData(infoKey, (cur: typeof info.data) => (cur ? { ...cur, job: j } : cur)) },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The check could not be started"),
    })

    const rows = job?.rows ?? []
    const total = job?.total || info.data?.total || 0
    const answerable = rows.filter((r) => !r.mustRefuse)
    const refuse = rows.filter((r) => r.mustRefuse)
    const invented = rows.filter((r) => r.invented.length).length
    const inventedMoney = rows.filter((r) => r.inventedMoney.length).length
    const scriptOk = rows.filter((r) => r.scriptOk).length
    const misses = rows.filter((r) => !r.ok || !r.scriptOk || r.inventedMoney.length)

    return (
        <section className="flex min-w-0 flex-col gap-2">
            <SectionTitle>Quality check</SectionTitle>
            {info.data && !info.data.bridge ? (
                <InlineNote tone="warning">JAWAF_ADMIN_SECRET is not set, so the admin cannot ask the engine. Set it in apps/admin and apps/main env files.</InlineNote>
            ) : info.data && !total ? (
                <p className="text-sm text-neutral-600 dark:text-neutral-400">No question set for this bot&apos;s website yet. Sets are matched by website, so any bot reading a site that has one can be checked. Write ml/jawaf-eval/questions/&lt;site&gt;.json from the pages it read (see ml/jawaf-eval/README.md) and register it in lib/jawaf-eval-sets.ts.</p>
            ) : (
                <p className="text-sm text-neutral-600 dark:text-neutral-400">{total ? `${total} questions in Nepali, Romanized Nepali and English, including ones it must refuse. It runs in the background - you can close this sheet. Nothing is charged.` : "Checking for a question set"}</p>
            )}
            {rows.length || running ? (
                <>
                    <Progress value={total ? (100 * rows.length) / total : 0} />
                    <dl className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-4">
                        <Score label="Correct" value={pct(answerable.filter((r) => r.ok).length, answerable.length)} bar="85%" ok={!answerable.length || answerable.filter((r) => r.ok).length / answerable.length >= 0.85} />
                        <Score label="Refusals" value={pct(refuse.filter((r) => r.ok).length, refuse.length)} bar="90%" ok={!refuse.length || refuse.filter((r) => r.ok).length / refuse.length >= 0.9} />
                        <Score label="Script" value={pct(scriptOk, rows.length)} bar="95%" ok={!rows.length || scriptOk / rows.length >= 0.95} />
                        <Score label="Invented prices" value={String(inventedMoney)} bar="0" ok={inventedMoney === 0} hint={invented ? `${invented} with other new numbers` : undefined} />
                    </dl>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                        {rows.length} of {total} asked{running ? ` - ${job?.label ?? "Checking"}` : job?.finishedAt ? ` - finished ${fmtDate(job.finishedAt, true)}` : ""}
                    </p>
                </>
            ) : null}
            {job?.status === "failed" && job.error ? <InlineNote tone="danger">{job.error}</InlineNote> : null}
            {poll.error ? <InlineNote>{poll.error instanceof Error ? poll.error.message : "Could not read the check"} - it keeps running; checking again.</InlineNote> : null}
            {house && !running && misses.length ? (
                <ul className="flex min-w-0 flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
                    {misses.map((r) => (
                        <li key={r.id} className="flex min-w-0 flex-col gap-0.5 py-2">
                            <span className="flex min-w-0 items-center gap-2">
                                <Dot tone="warn">{r.mustRefuse ? "Should refuse" : !r.ok ? "Missed" : !r.scriptOk ? "Wrong script" : "Invented price"}</Dot>
                                <span className="truncate text-xs text-neutral-500 dark:text-neutral-400">{r.id} - {r.status}</span>
                            </span>
                            <span className="text-sm text-neutral-900 dark:text-white">{r.question}</span>
                            <span className="line-clamp-3 text-xs text-neutral-600 dark:text-neutral-400">{r.reply}</span>
                        </li>
                    ))}
                </ul>
            ) : null}
            {canWrite && total && info.data?.bridge ? (
                <div className="flex gap-2">
                    <Button type="button" size="sm" variant="outline" className="cursor-pointer gap-1.5 rounded-xl" disabled={running || start.isPending} onClick={() => start.mutate()}>
                        {running || start.isPending ? <InlineLoader size={14} label="Checking" /> : <FlaskConical className="h-3.5 w-3.5" />}
                        {running ? "Checking" : rows.length ? "Run again" : "Run the quality check"}
                    </Button>
                </div>
            ) : null}
        </section>
    )
}

function Score({ label, value, bar, ok, hint }: { label: string; value: string; bar: string; ok: boolean; hint?: string }) {
    return (
        <div className="min-w-0 rounded-xl border border-neutral-200 px-3 py-2 dark:border-neutral-800">
            <dt className="truncate text-xs text-neutral-600 dark:text-neutral-400">{label}</dt>
            <dd className={ok ? "text-base font-semibold tabular-nums text-neutral-900 dark:text-white" : "text-base font-semibold tabular-nums text-rose-700 dark:text-rose-400"}>{value}</dd>
            <dd className="truncate text-xs text-neutral-500 dark:text-neutral-400">{hint ?? `bar ${bar}`}</dd>
        </div>
    )
}
