"use client"

import { MessagesSquare, ThumbsDown, ThumbsUp } from "lucide-react"
import { JAWAF_CHANNEL_LABELS, JAWAF_SCRIPT_LABELS, type JawafScript } from "@repo/boli/jawaf"
import { Page } from "@repo/ui/components/ui/page"
import { cn } from "@repo/ui/lib/utils"
import { ROUTES } from "@/lib/navigation"
import type { ConversationTranscript } from "@/types/jawaf"
import { Field, fmtDate, SectionTitle } from "../../../_components/jawaf-bits"
import { CONVERSATION_TITLE } from "./conversation-skeleton"

const CARD = "min-w-0 rounded-2xl border border-neutral-200 bg-white p-4 dark:border-neutral-800 dark:bg-neutral-900"
const scriptLabel = (s: string | null) => (s && s in JAWAF_SCRIPT_LABELS ? JAWAF_SCRIPT_LABELS[s as JawafScript] : s ?? "-")
/** A reply slower than this is marked (owner: watch slow replies). */
export const SLOW_MS = 10_000
const STATUS_WORD: Record<string, string> = { answered: "Answered", not_found: "Not found - contact card shown", credits: "Out of credits", offline: "Model unavailable - busy note shown", error: "Model unavailable - busy note shown" }

export function ConversationView({ t }: { t: ConversationTranscript }) {
    const back = t.prospectId
        ? { href: `${ROUTES.jawafDemos}?prospect=${encodeURIComponent(t.prospectId)}`, label: t.prospectBusiness ?? "Demo" }
        : { href: ROUTES.jawafConversations, label: "Conversations" }
    return (
        <Page title={CONVERSATION_TITLE} description={`${t.bot.name} - ${JAWAF_CHANNEL_LABELS[t.channel]} - ${fmtDate(t.startedAt, true)}`} icon={<MessagesSquare />} back={back}>
            <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:items-start">
                <TranscriptMessages t={t} />
                <aside className="flex min-w-0 flex-col gap-3"><TranscriptAside t={t} /></aside>
            </div>
        </Page>
    )
}

/** The messages with their sources, script, status, time and ratings. Shared by the page and the list's sheet. */
export function TranscriptMessages({ t }: { t: ConversationTranscript }) {
    return (
        <ol className="flex min-w-0 flex-col gap-3">
            {t.messages.length === 0 ? <li className="text-sm text-neutral-600 dark:text-neutral-400">No messages in this conversation.</li> : null}
            {t.messages.map((m) => (
                <li key={m.id} className={cn("flex min-w-0 flex-col gap-1", m.role === "user" ? "items-end" : "items-start")}>
                    <div className={cn(
                        "min-w-0 max-w-[90%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm",
                        m.role === "user" ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "border border-neutral-200 bg-white text-neutral-900 dark:border-neutral-800 dark:bg-neutral-900 dark:text-neutral-100",
                        m.role === "assistant" && m.status === "not_found" && "border-amber-300 dark:border-amber-700/60",
                    )}>
                        {m.text || <span className="text-neutral-500">(empty)</span>}
                    </div>
                    <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                        <span>{fmtDate(m.createdAt, true)}</span>
                        {m.script ? <span>{scriptLabel(m.script)}</span> : null}
                        {m.role === "assistant" && m.status ? <span className={m.status === "not_found" ? "text-amber-700 dark:text-amber-400" : undefined}>{STATUS_WORD[m.status] ?? m.status}</span> : null}
                        {m.latencyMs ? <span className={m.latencyMs > SLOW_MS ? "text-amber-700 dark:text-amber-400" : undefined}>{(m.latencyMs / 1000).toFixed(1)} s</span> : null}
                        {m.rating === 1 ? <span className="inline-flex items-center gap-1"><ThumbsUp className="size-3" /> Helpful</span> : null}
                        {m.rating === -1 ? <span className="inline-flex items-center gap-1 text-red-700 dark:text-red-400"><ThumbsDown className="size-3" /> Not helpful{m.ratingReason ? `: ${m.ratingReason}` : ""}</span> : null}
                    </p>
                    {m.sources.length ? (
                        <ul className="flex min-w-0 max-w-[90%] flex-col gap-1">
                            {m.sources.map((s) => (
                                <li key={s.n} className="min-w-0 rounded-xl bg-neutral-50 px-3 py-1.5 text-xs dark:bg-neutral-800/50">
                                    <span className="font-medium text-neutral-800 dark:text-neutral-200">[{s.n}] </span>
                                    {s.url ? <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-boli-sky-ink hover:underline">{s.title}</a> : <span className="text-neutral-800 dark:text-neutral-200">{s.title}</span>}
                                    <span className="text-neutral-500 dark:text-neutral-400"> - {s.kind}</span>
                                    {s.snippet ? <span className="mt-0.5 block line-clamp-2 text-neutral-600 dark:text-neutral-400">{s.snippet}</span> : null}
                                </li>
                            ))}
                        </ul>
                    ) : null}
                </li>
            ))}
        </ol>
    )
}

/** Who the visitor is and the conversation's details. Shared by the page and the list's sheet. */
export function TranscriptAside({ t }: { t: ConversationTranscript }) {
    const questions = t.messages.filter((m) => m.role === "user").length
    return (
        <>
            <section className={CARD}>
                <SectionTitle>Who we are talking to</SectionTitle>
                {t.contacts.length ? t.contacts.map((c, i) => (
                    <dl key={i} className="mt-2 flex min-w-0 flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
                        {c.fields.map((f) => <Field key={f.label} label={f.label}>{f.value}</Field>)}
                        <Field label="Left at">{fmtDate(c.createdAt, true)}</Field>
                        {c.notes ? <Field label="Notes">{c.notes}</Field> : null}
                    </dl>
                )) : <p className="mt-2 text-sm text-neutral-600 dark:text-neutral-400">The visitor did not leave contact details.</p>}
            </section>
            <section className={CARD}>
                <SectionTitle>Details</SectionTitle>
                <dl className="mt-2 flex min-w-0 flex-col divide-y divide-neutral-200 dark:divide-neutral-800">
                    <Field label="Bot">{t.bot.name}</Field>
                    <Field label="Workspace">{t.workspaceName}{t.house ? " (demo)" : ""}</Field>
                    <Field label="Channel">{JAWAF_CHANNEL_LABELS[t.channel]}</Field>
                    {t.pageUrl ? <Field label="On page"><span className="break-all">{t.pageUrl}</span></Field> : null}
                    <Field label="Script">{scriptLabel(t.script)}</Field>
                    <Field label="Questions">{questions}</Field>
                    <Field label="Started">{fmtDate(t.startedAt, true)}</Field>
                    <Field label="Last message">{fmtDate(t.lastAt, true)}</Field>
                </dl>
            </section>
        </>
    )
}
