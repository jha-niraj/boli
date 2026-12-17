"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, CircleAlert, PencilLine, RotateCcw } from "lucide-react"
import { formatCredits } from "@repo/boli"
import { JAWAF_CALL_SOURCE_LABELS, JAWAF_CALL_STATUS_LABELS, type JawafCallSource } from "@repo/boli/jawaf"
import { Button } from "@repo/ui/components/ui/button"
import { Skeleton } from "@repo/ui/components/ui/skeleton"
import { toast } from "@repo/ui/components/ui/toast"
import { cn } from "@repo/ui/lib/utils"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { getJawafCall, rerunJawafCallReview, setJawafFollowUpDone } from "@/actions/jawaf-call.action"
import { INBOX_KEYS } from "@/components/jawaf/inbox-bits"
import { JAWAF_CARD, unwrap } from "@/components/jawaf/keys"
import { StateBadge } from "@/components/jawaf/state-badge"
import type { JawafCallDetail, JawafCallSuggestion } from "@/types/jawaf-call"

export const CALL_KEYS = {
    call: (botId: string, callId: string | null) => ["jawaf", "call", botId, callId] as const,
}

/** `2:05`, or `45 s` under a minute; "-" when there is no length yet. */
export function formatCallLength(seconds: number | null): string {
    if (seconds === null) return "-"
    if (seconds < 60) return `${seconds} s`
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`
}

/** Who called: the contact's name, else the number, else what kind of call it was. */
export function callerLabel(c: { callerName: string | null; callerPhone: string | null; source: JawafCallSource }): string {
    return c.callerName ?? c.callerPhone ?? (c.source === "practice" ? "Test call" : "Caller")
}

const reviewComing = (d: JawafCallDetail | undefined) => !!d && d.conversationId !== null && (d.review.status === "pending" || d.review.status === "running")

/**
 * A voice call's part of the conversation sheet (plan/main/jawaf/jawaf-voice.md task 8): the recording, boli-chat's
 * review, follow-ups to tick off, the questions it could not answer ("Add to knowledge" opens the same Q&A sheet as
 * "Answer this"), and what the call would cost. The transcript below it is the conversation's messages. While the
 * review is coming it polls; when it lands the transcript and the list are read again (replies may now be "not found").
 */
export function CallSection({ botId, callId, canAnswer, onAddKnowledge }: {
    botId: string
    callId: string
    canAnswer: boolean
    onAddKnowledge: (s: JawafCallSuggestion) => void
}) {
    const queryClient = useQueryClient()
    const q = useQuery({
        queryKey: CALL_KEYS.call(botId, callId),
        queryFn: async () => unwrap(await getJawafCall({ botId, callId }), "The call could not be read."),
        refetchInterval: (query) => (reviewComing(query.state.data) ? 4000 : false),
    })
    const d = q.data

    // The review just landed: its "not found" marks and follow-ups change the transcript and the list.
    const lastStatus = React.useRef<string | null>(null)
    React.useEffect(() => {
        const status = d?.review.status ?? null
        if (lastStatus.current && lastStatus.current !== status && status === "done") {
            queryClient.invalidateQueries({ queryKey: INBOX_KEYS.conversations(botId) }).catch(() => undefined)
            const conv = d?.conversationId ?? null
            if (conv) queryClient.invalidateQueries({ queryKey: INBOX_KEYS.conversation(botId, conv) }).catch(() => undefined)
        }
        lastStatus.current = status
    }, [d?.review.status, d?.conversationId, botId, queryClient])

    const followUp = useMutation({
        mutationFn: async (v: { id: string; done: boolean }) => unwrap(await setJawafFollowUpDone({ botId, ...v }), "That could not be saved."),
        onSuccess: async (_r, v) => {
            toast.success(v.done ? "Marked done" : "Marked open")
            await queryClient.invalidateQueries({ queryKey: CALL_KEYS.call(botId, callId) })
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "That could not be saved."),
    })
    const rerun = useMutation({
        mutationFn: async () => unwrap(await rerunJawafCallReview({ botId, callId }), "The review could not be started."),
        onSuccess: async () => {
            toast.success("Reviewing the call again")
            await queryClient.invalidateQueries({ queryKey: CALL_KEYS.call(botId, callId) })
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The review could not be started."),
    })

    if (q.isError) {
        return (
            <p className="text-sm text-neutral-700 dark:text-neutral-300">
                {q.error instanceof Error ? q.error.message : "The call could not be read."}{" "}
                <Button variant="link" size="sm" className="h-auto cursor-pointer p-0" onClick={() => { q.refetch().catch(() => undefined) }}>Try again</Button>
            </p>
        )
    }
    if (!d) return <CallSectionSkeleton />

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col gap-3 p-4")}>
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Call</h3>
                    <StateBadge dot={d.status === "failed" ? "red" : d.status === "in_progress" ? "amber" : "neutral"}>{JAWAF_CALL_STATUS_LABELS[d.status]}</StateBadge>
                    <span className="text-xs text-neutral-600 tabular-nums dark:text-neutral-400">
                        {formatCallLength(d.seconds)} - {JAWAF_CALL_SOURCE_LABELS[d.source]}
                    </span>
                </div>
                {d.recordingUrl ? (
                    <audio controls preload="none" src={d.recordingUrl} className="w-full min-w-0" aria-label="Call recording" />
                ) : (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">No recording yet. It appears here a little after the call.</p>
                )}
            </section>

            <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col gap-2 p-4")}>
                <div className="flex min-w-0 items-center justify-between gap-3">
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Review</h3>
                    {canAnswer && (d.review.status === "done" || d.review.status === "failed") && d.conversationId ? (
                        <Button type="button" size="sm" variant="ghost" className="h-7 cursor-pointer gap-1.5 px-2 text-xs" disabled={rerun.isPending} onClick={() => rerun.mutate()}>
                            {rerun.isPending ? <InlineLoader size={12} label="Starting" /> : <RotateCcw className="h-3.5 w-3.5" />} Run again
                        </Button>
                    ) : null}
                </div>
                {d.review.status === "done" ? (
                    <p className="whitespace-pre-wrap break-words text-sm text-neutral-800 dark:text-neutral-200">{d.review.summary ?? "No summary."}</p>
                ) : d.review.status === "failed" ? (
                    <p className="flex items-start gap-2 text-sm text-neutral-700 dark:text-neutral-300">
                        <CircleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" /> {d.review.error ?? "The review could not be finished."}
                    </p>
                ) : d.conversationId ? (
                    <p className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400"><InlineLoader size={14} label="Reviewing" /> Boli&apos;s model is reading the call</p>
                ) : (
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">The review starts once the call is saved.</p>
                )}
            </section>

            {d.followUps.length ? (
                <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col p-4")}>
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Follow-ups</h3>
                    <ul className="mt-1 flex min-w-0 flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
                        {d.followUps.map((f) => (
                            <li key={f.id} className="flex min-w-0 items-center gap-3 py-2">
                                <p className={cn("min-w-0 flex-1 break-words text-sm", f.status === "done" ? "text-neutral-500 line-through dark:text-neutral-400" : "text-neutral-900 dark:text-neutral-100")}>{f.text}</p>
                                {canAnswer ? (
                                    <Button type="button" size="sm" variant="outline" className="shrink-0 cursor-pointer gap-1.5" disabled={followUp.isPending}
                                        onClick={() => followUp.mutate({ id: f.id, done: f.status !== "done" })}>
                                        {followUp.isPending && followUp.variables?.id === f.id ? <InlineLoader size={12} label="Saving" /> : f.status === "done" ? <RotateCcw className="h-3.5 w-3.5" /> : <Check className="h-3.5 w-3.5" />}
                                        {f.status === "done" ? "Reopen" : "Done"}
                                    </Button>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}

            {d.suggestions.length ? (
                <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col p-4")}>
                    <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Questions it could not answer</h3>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">Add the answer and Jawaf uses it on the next call and chat.</p>
                    <ul className="mt-1 flex min-w-0 flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
                        {d.suggestions.map((s) => (
                            <li key={s.messageId} className="flex min-w-0 items-center gap-3 py-2">
                                <div className="min-w-0 flex-1">
                                    <p className="break-words text-sm text-neutral-900 dark:text-neutral-100">{s.question}</p>
                                    {s.asked !== s.question ? <p className="truncate text-xs text-neutral-600 dark:text-neutral-400" title={s.asked}>Asked: {s.asked}</p> : null}
                                </div>
                                {s.added ? <StateBadge dot="sky">Added</StateBadge> : canAnswer ? (
                                    <Button type="button" size="sm" variant="outline" className="shrink-0 cursor-pointer gap-1.5" data-sheet-keep-open="" onClick={() => onAddKnowledge(s)}>
                                        <PencilLine className="h-3.5 w-3.5" /> Add to knowledge
                                    </Button>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                </section>
            ) : null}

            <section className={cn(JAWAF_CARD, "p-4")}>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Credits</h3>
                <dl className="mt-1 flex min-w-0 flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
                    <CreditRow label={`Sarvam call, ${d.credits.sarvamMinutes} ${d.credits.sarvamMinutes === 1 ? "minute" : "minutes"}`} micro={d.credits.sarvamCostMicro} />
                    <CreditRow label={`Review, ${d.credits.reviewInputTokens.toLocaleString("en-US")} in / ${d.credits.reviewOutputTokens.toLocaleString("en-US")} out tokens`} micro={d.credits.reviewCostMicro} />
                    <CreditRow label="Total" micro={d.credits.creditsMicro} strong />
                </dl>
                {!d.credits.charged ? <p className="mt-2 text-xs text-neutral-600 dark:text-neutral-400">Not charged during the test.</p> : null}
            </section>
        </div>
    )
}

function CreditRow({ label, micro, strong }: { label: string; micro: number; strong?: boolean }) {
    return (
        <div className="flex min-w-0 items-center justify-between gap-3 py-2 text-sm">
            <dt className="min-w-0 truncate text-neutral-700 dark:text-neutral-300">{label}</dt>
            <dd className={cn("shrink-0 tabular-nums text-neutral-900 dark:text-neutral-100", strong && "font-semibold")}>{formatCredits(micro)} credits</dd>
        </div>
    )
}

/** The call section's shape while it loads: the call card with its player, the review lines, the credits rows. */
export function CallSectionSkeleton() {
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className={cn(JAWAF_CARD, "flex flex-col gap-3 p-4")}>
                <Skeleton className="h-4 w-40 rounded" />
                <Skeleton className="h-10 w-full rounded-full" />
            </div>
            <div className={cn(JAWAF_CARD, "flex flex-col gap-2 p-4")}>
                <Skeleton className="h-4 w-20 rounded" />
                <Skeleton className="h-3.5 w-full rounded" />
                <Skeleton className="h-3.5 w-4/5 rounded" />
            </div>
            <div className={cn(JAWAF_CARD, "flex flex-col gap-3 p-4")}>
                <Skeleton className="h-4 w-20 rounded" />
                {[0, 1, 2].map((i) => <div key={i} className="flex justify-between"><Skeleton className="h-3.5 w-48 rounded" /><Skeleton className="h-3.5 w-20 rounded" /></div>)}
            </div>
        </div>
    )
}
