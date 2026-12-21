"use client"

import type { ReactNode } from "react"
import { PencilLine, ThumbsDown, ThumbsUp } from "lucide-react"
import { JAWAF_CHANNEL_LABELS, JAWAF_SCRIPT_LABELS, type JawafScript } from "@repo/boli/jawaf"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { cn } from "@repo/ui/lib/utils"
import { ContactStatusBadge } from "@/components/jawaf/inbox-bits"
import { JAWAF_CARD } from "@/components/jawaf/keys"
import { ROUTES } from "@/lib/navigation"
import { formatDateTime } from "@/lib/platform-display"
import type { JawafTranscript, JawafTranscriptMessage } from "@/types/jawaf-inbox"

/** A reply slower than this is marked. */
const SLOW_MS = 10_000
const STATUS_WORD: Record<string, string> = { answered: "Answered", not_found: "Not found - contact card shown", credits: "Out of credits", offline: "Model unavailable - busy note and contact card shown", error: "Model unavailable - busy note and contact card shown" }
const scriptLabel = (s: string | null) => (s && s in JAWAF_SCRIPT_LABELS ? JAWAF_SCRIPT_LABELS[s as JawafScript] : null)

/**
 * One conversation: the messages with their sources, script, status, time and ratings ("Fix this answer" under each
 * reply when the person may answer), then who the visitor is and the details.
 */
export function Transcript({ t, onFix }: { t: JawafTranscript; onFix?: (question: string, reply: JawafTranscriptMessage) => void }) {
    const questionBefore = (i: number) => {
        for (let j = i - 1; j >= 0; j--) if (t.messages[j]?.role === "user") return t.messages[j]?.text ?? ""
        return ""
    }
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <ol className="flex min-w-0 flex-col gap-3">
                {t.messages.length === 0 ? <li className="text-sm text-neutral-600 dark:text-neutral-400">No messages in this conversation.</li> : null}
                {t.messages.map((m, i) => (
                    <li key={m.id} className={cn("flex min-w-0 flex-col gap-1", m.role === "user" ? "items-end" : "items-start")}>
                        <div className={cn(
                            "min-w-0 max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm",
                            m.role === "user"
                                ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900"
                                : "border border-neutral-200 bg-white text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100",
                            m.role === "assistant" && m.status === "not_found" && "border-amber-300 dark:border-amber-700/60",
                        )}>
                            {m.text || <span className="text-neutral-500">(empty)</span>}
                        </div>
                        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                            <span>{formatDateTime(m.createdAt)}</span>
                            {scriptLabel(m.script) ? <span>{scriptLabel(m.script)}</span> : null}
                            {m.role === "assistant" && m.status ? (
                                <span className={m.status === "not_found" ? "text-amber-700 dark:text-amber-400" : undefined}>
                                    {t.channel === "call" && m.status === "not_found" ? "Could not answer" : (STATUS_WORD[m.status] ?? m.status)}
                                </span>
                            ) : null}
                            {m.latencyMs ? <span className={m.latencyMs > SLOW_MS ? "text-amber-700 dark:text-amber-400" : undefined}>{(m.latencyMs / 1000).toFixed(1)} s</span> : null}
                            {m.rating === 1 ? <span className="inline-flex items-center gap-1"><ThumbsUp className="size-3" /> Helpful</span> : null}
                            {m.rating === -1 ? (
                                <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400">
                                    <ThumbsDown className="size-3" /> Not helpful{m.ratingReason ? `: ${m.ratingReason}` : ""}
                                </span>
                            ) : null}
                        </p>
                        {m.sources.length ? (
                            <ul className="flex min-w-0 max-w-[90%] flex-col gap-1">
                                {m.sources.map((s) => (
                                    <li key={s.n} className="min-w-0 rounded-xl bg-neutral-50 px-3 py-1.5 text-xs dark:bg-neutral-800/50">
                                        <span className="font-medium text-neutral-800 dark:text-neutral-200">[{s.n}] </span>
                                        {s.url ? (
                                            <a href={s.url} target="_blank" rel="noopener noreferrer" className="cursor-pointer text-boli-sky-ink hover:underline">{s.title}</a>
                                        ) : <span className="text-neutral-800 dark:text-neutral-200">{s.title}</span>}
                                        {s.snippet ? <span className="mt-0.5 line-clamp-2 block text-neutral-600 dark:text-neutral-400">{s.snippet}</span> : null}
                                    </li>
                                ))}
                            </ul>
                        ) : null}
                        {m.role === "assistant" && onFix ? (
                            <Button type="button" variant="ghost" size="sm" className="h-7 cursor-pointer gap-1.5 px-2 text-xs" data-sheet-keep-open="" onClick={() => onFix(questionBefore(i), m)}>
                                <PencilLine className="h-3.5 w-3.5" /> {m.status === "answered" ? "Fix this answer" : "Answer this"}
                            </Button>
                        ) : null}
                    </li>
                ))}
            </ol>

            <section className={cn(JAWAF_CARD, "p-4")}>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Who we are talking to</h3>
                {t.contacts.length ? t.contacts.map((c) => (
                    <div key={c.id} className="mt-2 flex min-w-0 flex-col gap-2">
                        <dl className="flex min-w-0 flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
                            {c.fields.map((f) => <Row key={f.key} label={f.label}>{f.value}</Row>)}
                            <Row label="Left on">{formatDateTime(c.createdAt)}</Row>
                            <Row label="Status"><ContactStatusBadge status={c.status} /></Row>
                        </dl>
                        <Button asChild variant="outline" size="sm" className="w-fit cursor-pointer">
                            <AppLink href={`${ROUTES.jawafContacts}?c=${encodeURIComponent(c.id)}`}>Open in Contacts</AppLink>
                        </Button>
                    </div>
                )) : <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">The visitor did not leave contact details.</p>}
            </section>

            <section className={cn(JAWAF_CARD, "p-4")}>
                <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Details</h3>
                <dl className="mt-2 flex min-w-0 flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
                    <Row label="Channel">{JAWAF_CHANNEL_LABELS[t.channel]}</Row>
                    {t.pageUrl ? <Row label="On page"><span className="break-all">{t.pageUrl}</span></Row> : null}
                    {scriptLabel(t.script) ? <Row label="Wrote in">{scriptLabel(t.script)}</Row> : null}
                    <Row label="Questions">{t.messages.filter((m) => m.role === "user").length}</Row>
                    <Row label="Started">{formatDateTime(t.startedAt)}</Row>
                    <Row label="Last message">{formatDateTime(t.lastAt)}</Row>
                    <Row label="Handled">{t.handledAt ? `${formatDateTime(t.handledAt)}${t.handledByName ? ` by ${t.handledByName}` : ""}` : "Not yet"}</Row>
                </dl>
            </section>
        </div>
    )
}

function Row({ label, children }: { label: string; children: ReactNode }) {
    return (
        <div className="grid min-w-0 grid-cols-[8rem_minmax(0,1fr)] items-center gap-3 py-2 text-sm">
            <dt className="truncate text-xs text-neutral-600 dark:text-neutral-400">{label}</dt>
            <dd className="min-w-0 break-words text-neutral-900 dark:text-neutral-100">{children}</dd>
        </div>
    )
}
