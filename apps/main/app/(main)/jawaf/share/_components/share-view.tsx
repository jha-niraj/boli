"use client"

import * as React from "react"
import { useRouter } from "next/navigation"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowRight, Check, Download, ExternalLink, Printer, Radio } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { ConfirmPopover } from "@repo/ui/components/ui/confirm-popover"
import { Page } from "@repo/ui/components/ui/page"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { toast } from "@repo/ui/components/ui/toast"
import { useUrlTab } from "@repo/ui/hooks/use-url-tab"
import { cn } from "@repo/ui/lib/utils"
import { CopyButton } from "@repo/brand/code-tabs"
import { Segmented } from "@repo/brand/segmented"
import { getJawafShareState, goJawafLive, takeJawafOffline } from "@/actions/jawaf/share.action"
import { JAWAF_CARD, JAWAF_KEYS, unwrap } from "@/components/jawaf/keys"
import { jawafPublicLabel, jawafPublicUrl } from "@/components/jawaf/public-link"
import { JawafQr } from "@/components/jawaf/public/qr"
import { StateBadge } from "@/components/jawaf/state-badge"
import { ROUTES } from "@/lib/navigation"
import type { JawafShareState } from "@/types/jawaf-share"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"

export const SHARE_TABS = [
    { value: "link", label: "Link" },
    { value: "qr", label: "QR poster" },
    { value: "website", label: "Website" },
] as const
type TabId = (typeof SHARE_TABS)[number]["value"]
const TAB_IDS = SHARE_TABS.map((t) => t.value)

const shareKey = (botId: string) => ["jawaf", "share", botId] as const

const LINK = "text-boli-sky-ink underline-offset-4 hover:underline"
const MUTED = "text-xs leading-5 text-neutral-600 dark:text-neutral-400"

/**
 * Jawaf Share: the go-live card on top (draft: the checklist and Go live; live: the state and Take offline), then the
 * tabs Link / QR poster / Website. While the bot is a draft the tabs say "go live first" instead of handing out a link
 * that answers "not found".
 */
export function ShareView({ initial, initialTab, canManage }: { initial: JawafShareState; initialTab: string | string[] | undefined; canManage: boolean }) {
    const [tab, setTab] = useUrlTab<TabId>(TAB_IDS, initialTab, "link")
    const queryClient = useQueryClient()
    const router = useRouter()
    const state = useQuery({
        queryKey: shareKey(initial.botId),
        queryFn: async () => unwrap(await getJawafShareState(initial.botId)),
        initialData: initial,
    }).data ?? initial

    const settle = async (next: JawafShareState) => {
        queryClient.setQueryData(shareKey(next.botId), next)
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: JAWAF_KEYS.switcher }),
            queryClient.invalidateQueries({ queryKey: JAWAF_KEYS.bot(next.botId) }),
        ])
        // Home's live card and the sidebar read the bot's status from the server render.
        router.refresh()
    }
    const goLive = useMutation({
        mutationFn: async () => unwrap(await goJawafLive(state.botId), "Your bot could not go live."),
        onSuccess: async (next) => {
            toast.success("Your bot is live", { description: "Copy the link, print the QR poster or add the button to your website." })
            await settle(next)
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Your bot could not go live."),
    })
    const offline = useMutation({
        mutationFn: async () => unwrap(await takeJawafOffline(state.botId), "Your bot could not be taken offline."),
        onSuccess: async (next) => {
            toast.success("Taken offline", { description: "The link, QR code and website button stop answering until you go live again." })
            await settle(next)
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Your bot could not be taken offline."),
    })

    const copy = JAWAF_PAGES.share
    const live = state.status === "live"
    return (
        <Page
            title={copy.title}
            description={copy.description}
            width="reading"
            tabs={SHARE_TABS.map((t) => ({ value: t.value, label: t.label }))}
            tab={tab}
            onTabChange={(v) => setTab(v as TabId)}
        >
            <div className="flex min-w-0 flex-col gap-4 pb-8">
                {live
                    ? <LiveCard state={state} canManage={canManage} onOffline={() => offline.mutateAsync().then(() => undefined)} />
                    : <GoLiveCard state={state} canManage={canManage} pending={goLive.isPending} onGoLive={() => goLive.mutate()} />}
                {!live ? (
                    <section className={cn(JAWAF_CARD, "p-4 sm:p-5")}>
                        <h2 className="text-base font-semibold text-neutral-900 dark:text-white">{SHARE_TABS.find((t) => t.value === tab)?.label}</h2>
                        <p className={MUTED}>
                            {tab === "link" ? "Your link shows here once your bot is live. Until then it answers \"not found\", so it is not offered for copying."
                                : tab === "qr" ? "The QR poster to print for your counter shows here once your bot is live."
                                : "The button for your website shows here once your bot is live."}
                        </p>
                    </section>
                ) : tab === "link" ? <LinkTab state={state} />
                    : tab === "qr" ? <QrTab state={state} />
                    : <WebsiteTab state={state} />}
            </div>
        </Page>
    )
}

// ---------------------------------------------------------------------------------------------------------------------
// Go live / live
// ---------------------------------------------------------------------------------------------------------------------

function GoLiveCard({ state, canManage, pending, onGoLive }: { state: JawafShareState; canManage: boolean; pending: boolean; onGoLive: () => void }) {
    const { check } = state
    const steps = [
        {
            id: "source",
            label: "Read at least one source",
            hint: check.sourcesRead > 0 ? `${check.sourcesRead} ${check.sourcesRead === 1 ? "page or file" : "pages and files"} read` : "A website page or a file, so your bot has something to answer from",
            done: check.sourcesRead > 0,
            links: [
                { href: `${ROUTES.jawafKnowledge}?tab=pages`, label: "Pages" },
                { href: `${ROUTES.jawafKnowledge}?tab=files`, label: "Files" },
            ],
        },
        {
            id: "about",
            label: "Approve the About section",
            hint: check.aboutApproved ? "Approved" : check.aboutDrafted ? "Drafted and waiting for you" : "A few lines on who you are and what you do",
            done: check.aboutApproved,
            links: [{ href: `${ROUTES.jawafKnowledge}?tab=facts`, label: "Facts" }],
        },
    ]
    return (
        <section className={cn(JAWAF_CARD, "overflow-hidden")}>
            <div className="flex min-w-0 flex-col gap-1 p-4 sm:p-5">
                <div className="flex min-w-0 items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-neutral-900 dark:text-white">{state.name} is a draft</h2>
                    <StateBadge dot="neutral">Draft</StateBadge>
                </div>
                <p className={MUTED}>Only your team can try it in the playground. Go live and anyone with the link can ask it questions - no sign-in.</p>
            </div>
            <ol className="divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                {steps.map((s, i) => (
                    <li key={s.id} className="flex min-w-0 items-center gap-3 px-4 py-3 sm:px-5">
                        <span
                            aria-hidden
                            className={cn(
                                "flex size-7 shrink-0 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                                s.done ? "bg-boli-sky text-white dark:bg-boli-sky-dark dark:text-neutral-950" : "bg-neutral-100 text-neutral-600 ring-1 ring-inset ring-neutral-200 dark:bg-neutral-800 dark:text-neutral-300 dark:ring-neutral-700",
                            )}
                        >
                            {s.done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                        </span>
                        <div className="min-w-0 flex-1">
                            <p className={cn("truncate text-sm font-medium", s.done ? "text-neutral-600 dark:text-neutral-400" : "text-neutral-900 dark:text-white")}>
                                {s.label}<span className="sr-only">{s.done ? " - done" : " - to do"}</span>
                            </p>
                            <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">{s.hint}</p>
                        </div>
                        {!s.done ? (
                            <div className="flex shrink-0 items-center gap-1">
                                {s.links.map((l) => (
                                    <Button key={l.href} asChild variant="ghost" size="sm" className="cursor-pointer">
                                        <AppLink href={l.href}>{l.label}</AppLink>
                                    </Button>
                                ))}
                            </div>
                        ) : null}
                    </li>
                ))}
            </ol>
            <div className="flex min-w-0 flex-wrap items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3 sm:px-5 dark:border-neutral-800">
                <p className={cn(MUTED, "min-w-0")}>
                    {!canManage ? "Going live needs Settings access to Jawaf. Ask the workspace owner."
                        : check.ready ? "Everything is ready. You can take it offline again at any time."
                        : "Finish the steps above to go live."}
                </p>
                <Button type="button" size="sm" className="shrink-0 cursor-pointer gap-1.5" disabled={!canManage || !check.ready || pending} onClick={onGoLive}>
                    <Radio className="h-3.5 w-3.5" /> {pending ? "Going live..." : "Go live"}
                </Button>
            </div>
        </section>
    )
}

function LiveCard({ state, canManage, onOffline }: { state: JawafShareState; canManage: boolean; onOffline: () => Promise<void> }) {
    return (
        <section className={cn(JAWAF_CARD, "flex min-w-0 flex-wrap items-center justify-between gap-3 p-4 sm:p-5")}>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
                <div className="flex min-w-0 items-center gap-2">
                    <h2 className="truncate text-base font-semibold text-neutral-900 dark:text-white">{state.name} is live</h2>
                    {state.paused ? <StateBadge dot="amber">Paused by Boli</StateBadge> : <StateBadge dot="sky">Live</StateBadge>}
                </div>
                <p className={MUTED}>
                    {state.paused
                        ? "The Boli team paused it, so the page says it is not taking questions. Write to us to turn it back on."
                        : "Anyone with the link, the QR code or your website button can ask it questions."}
                </p>
            </div>
            {canManage ? (
                <ConfirmPopover
                    title="Take your bot offline?"
                    description="The link, QR code and website button stop answering until you go live again. Nothing is deleted."
                    confirmLabel="Take offline"
                    onConfirm={onOffline}
                >
                    <Button type="button" variant="outline" size="sm" className="shrink-0 cursor-pointer">Take offline</Button>
                </ConfirmPopover>
            ) : null}
        </section>
    )
}

// ---------------------------------------------------------------------------------------------------------------------
// Tabs
// ---------------------------------------------------------------------------------------------------------------------

function LinkTab({ state }: { state: JawafShareState }) {
    const url = jawafPublicUrl(state.slug)
    return (
        <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col gap-4 p-4 sm:p-5")}>
            <div className="flex min-w-0 flex-col gap-1">
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">Your public link</h2>
                <p className={MUTED}>A chat page with no sign-in. Put it on your Facebook page, in your Instagram bio, your WhatsApp status or Google Business profile.</p>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
                <span className="min-w-0 max-w-full flex-1 truncate rounded-full bg-neutral-50 px-3.5 py-2 font-mono text-xs text-neutral-900 ring-1 ring-inset ring-neutral-200 dark:bg-neutral-950 dark:text-neutral-100 dark:ring-neutral-800">
                    {jawafPublicLabel(state.slug)}
                </span>
                <CopyButton text={url} label="Copy link" className="ring-1 ring-inset ring-neutral-200 dark:ring-neutral-800" />
                <Button asChild variant="outline" size="sm" className="cursor-pointer gap-1.5">
                    <a href={url} target="_blank" rel="noopener noreferrer"><ExternalLink className="h-3.5 w-3.5" /> Open</a>
                </Button>
            </div>
            <p className={MUTED}>
                Conversations started from this link are marked &quot;Link&quot; in <AppLink href={ROUTES.jawafConversations} className={LINK}>Conversations</AppLink>.
            </p>
        </section>
    )
}

function QrTab({ state }: { state: JawafShareState }) {
    const poster = `/j/${state.slug}/poster`
    return (
        <>
            <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col gap-4 p-4 sm:flex-row sm:items-center sm:p-5")}>
                <div className="w-32 shrink-0 overflow-hidden rounded-xl ring-1 ring-inset ring-neutral-200 dark:ring-neutral-800">
                    <JawafQr slug={state.slug} className="block aspect-square w-full" />
                </div>
                <div className="flex min-w-0 flex-col gap-3">
                    <div className="flex min-w-0 flex-col gap-1">
                        <h2 className="text-base font-semibold text-neutral-900 dark:text-white">QR code and poster</h2>
                        <p className={MUTED}>
                            Print the A5 poster for your counter or reception, or put the code on a menu, a flyer or a visiting card. Conversations from it are marked &quot;QR code&quot;.
                        </p>
                    </div>
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <Button asChild size="sm" className="cursor-pointer gap-1.5">
                            <a href={poster} target="_blank" rel="noopener noreferrer"><Printer className="h-3.5 w-3.5" /> Open poster to print</a>
                        </Button>
                        <Button asChild variant="outline" size="sm" className="cursor-pointer gap-1.5">
                            <a href={`/j/${state.slug}/api/qr.png?download=1&scale=24`}><Download className="h-3.5 w-3.5" /> PNG</a>
                        </Button>
                        <Button asChild variant="outline" size="sm" className="cursor-pointer gap-1.5">
                            <a href={`/j/${state.slug}/api/qr.svg?download=1`}><Download className="h-3.5 w-3.5" /> SVG</a>
                        </Button>
                    </div>
                </div>
            </section>
            <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col overflow-hidden")}>
                <div className="flex min-w-0 items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 sm:px-5 dark:border-neutral-800">
                    <h2 className="truncate text-base font-semibold text-neutral-900 dark:text-white">Poster preview</h2>
                    <a href={poster} target="_blank" rel="noopener noreferrer" className={cn(LINK, "inline-flex shrink-0 cursor-pointer items-center gap-1 text-xs")}>
                        Open <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                </div>
                {/* Same origin, so the poster page frames here; lazy so the tab costs nothing until it is opened. */}
                <iframe src={poster} title={`${state.name} QR poster`} loading="lazy" className="block h-[40rem] w-full border-0 bg-boli-ground" />
            </section>
        </>
    )
}

function snippet(url: string, name: string): string {
    const label = `Ask ${name}`.replace(/[<>&"]/g, "")
    return [
        `<a href="${url}" target="_blank" rel="noopener"`,
        `   style="display:inline-block;padding:12px 20px;border-radius:999px;background:#141414;color:#fff;font:500 15px/1.2 system-ui,sans-serif;text-decoration:none">`,
        `  ${label}`,
        `</a>`,
    ].join("\n")
}

function WebsiteTab({ state }: { state: JawafShareState }) {
    const code = snippet(`${jawafPublicUrl(state.slug)}`, state.name)
    const [how, setHow] = React.useState<"html" | "wordpress">("html")
    return (
        <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col gap-4 p-4 sm:p-5")}>
            <div className="flex min-w-0 flex-col gap-1">
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">A button on your website</h2>
                <p className={MUTED}>Paste this where the button should appear. It opens your chat page in a new tab, so it works on any website builder.</p>
            </div>
            <div className="min-w-0 overflow-hidden rounded-xl border border-neutral-200 dark:border-neutral-800">
                <div className="flex min-w-0 items-center justify-between gap-2 border-b border-neutral-200 bg-neutral-50 px-3 py-1.5 dark:border-neutral-800 dark:bg-neutral-950">
                    <span className="text-xs text-neutral-600 dark:text-neutral-400">HTML</span>
                    <CopyButton text={code} label="Copy code" />
                </div>
                <ScrollArea orientation="horizontal">
                    <pre className="min-w-max px-4 py-3 font-mono text-xs leading-5 text-neutral-900 dark:text-neutral-100">{code}</pre>
                </ScrollArea>
            </div>
            <div className="flex min-w-0 flex-col gap-2">
                <Segmented
                    label="Install steps for"
                    size="sm"
                    value={how}
                    onValueChange={setHow}
                    options={[{ value: "html", label: "Plain HTML" }, { value: "wordpress", label: "WordPress" }]}
                    className="w-fit"
                />
                <ol className="flex list-decimal flex-col gap-1.5 pl-5 text-sm text-neutral-700 dark:text-neutral-300">
                    {how === "html" ? (
                        <>
                            <li>Open the page&apos;s HTML file (or your builder&apos;s &quot;Embed code&quot; / &quot;Custom HTML&quot; box).</li>
                            <li>Paste the code where the button should show, for example in the header or the contact section.</li>
                            <li>Save and publish, then press the button once to check it opens your chat page.</li>
                        </>
                    ) : (
                        <>
                            <li>In WordPress, open the page or post and press + to add a block.</li>
                            <li>Choose the <span className="font-medium">Custom HTML</span> block and paste the code. For every page, add it to a widget area under Appearance &gt; Widgets.</li>
                            <li>Update the page, then press the button once to check it opens your chat page.</li>
                        </>
                    )}
                </ol>
            </div>
            <p className={MUTED}>A chat bubble that opens on your own page, with one script tag, comes next.</p>
        </section>
    )
}
