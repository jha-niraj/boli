"use client"

import { useState } from "react"
import { Copy, KeyRound } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { Segmented } from "@repo/brand/segmented"
import { KURA, RATE_LIMIT_PER_MIN } from "@repo/boli"
import { AppFrame, FrameSidebar, ScreenTitle } from "./app-frame"
import { ChatBubble } from "./chat-bubble"
import { SAMPLE_BARS, SAMPLE_JAWAF, SAMPLE_KEYS, SAMPLE_KURA, SAMPLE_USAGE } from "./sample"

/*
 * The product tour (owner pick, 2026-12-10): one big app frame and a Segmented switch for Kura, API keys, Usage and
 * Jawaf. The only client island in the mock-ups besides the pricing card - the switch is the shared Segmented, every
 * screen is a drawing. The frame's address and sidebar follow the tab. Illustrative data from ./sample.
 */

export type TourTab = "kura" | "keys" | "usage" | "jawaf"

type TabInfo = { label: string; path: string; frame: string; caption: string }

const ORDER: readonly TourTab[] = ["kura", "keys", "usage", "jawaf"]

const TABS: Record<TourTab, TabInfo> = {
    kura: {
        label: KURA.name,
        path: "/kura",
        frame: "Kura writing a formal leave email from a request in Romanized Nepali",
        caption: `${KURA.name}: ${KURA.subtitle}.`,
    },
    keys: {
        label: "API keys",
        path: "/keys",
        frame: "The API keys page with three named keys",
        caption: "Keys you can name and revoke. The secret shows once.",
    },
    usage: {
        label: "Usage",
        path: "/usage",
        frame: "The usage page: requests, tokens and credits spent over 30 days",
        caption: "Every call with its tokens and its cost in rupees.",
    },
    jawaf: {
        label: "Jawaf",
        path: "/jawaf/insights",
        frame: "Jawaf insights: the questions visitors asked and which still need an answer",
        caption: "Jawaf (in pilot): what your visitors asked, and what still needs an answer.",
    },
}

export function ProductTour({ className, initial = "kura" }: { className?: string; initial?: TourTab }) {
    const [tab, setTab] = useState<TourTab>(initial)
    const current = TABS[tab]
    return (
        <div className={cn("grid min-w-0 justify-items-center gap-6", className)}>
            <Segmented label="Product tour" value={tab} onValueChange={setTab} options={ORDER.map((t) => ({ value: t, label: TABS[t].label }))} className="max-w-full" />
            <AppFrame
                path={current.path}
                label={current.frame}
                className="max-w-4xl"
                bodyClassName="min-h-[300px] sm:p-6"
                sidebar={<FrameSidebar items={ORDER.map((t) => TABS[t].label)} active={current.label} />}
            >
                {tab === "kura" ? <TourKura /> : tab === "keys" ? <TourKeys /> : tab === "usage" ? <TourUsage /> : <TourJawaf />}
            </AppFrame>
            <p aria-live="polite" className="max-w-xl text-center text-sm text-boli-text">
                {current.caption}
            </p>
        </div>
    )
}

function TourKura() {
    return (
        <div className="grid gap-3">
            <ChatBubble from="me">{SAMPLE_KURA.leaveAsk}</ChatBubble>
            <ChatBubble>{SAMPLE_KURA.leaveAnswer}</ChatBubble>
        </div>
    )
}

function TourKeys() {
    return (
        <div className="min-w-0">
            <ScreenTitle title="API keys" line="Use them with any OpenAI SDK." />
            <div className="divide-y divide-boli-line rounded-xl ring-1 ring-boli-line">
                {SAMPLE_KEYS.map((k) => (
                    <div key={k.name} className="flex min-w-0 items-center gap-3 px-3 py-2.5 text-[13px]">
                        <KeyRound aria-hidden className="size-4 shrink-0 text-boli-muted" />
                        <span className="w-20 shrink-0 truncate text-boli-ink sm:w-24">{k.name}</span>
                        <span className="min-w-0 flex-1 truncate font-mono text-xs text-boli-text">{k.key}</span>
                        <span className="hidden shrink-0 text-xs text-boli-muted sm:block">{k.used}</span>
                        <Copy aria-hidden className="size-3.5 shrink-0 text-boli-muted" />
                    </div>
                ))}
            </div>
            <p className="mt-3 text-xs text-boli-muted">{RATE_LIMIT_PER_MIN} requests a minute per account, shared by every key.</p>
        </div>
    )
}

function TourUsage() {
    const stats = [
        ["Requests", SAMPLE_USAGE.requests.toLocaleString("en-US")],
        ["Tokens", SAMPLE_USAGE.tokensLabel],
        ["Credits", SAMPLE_USAGE.spentCredits],
    ] as const
    return (
        <div className="min-w-0">
            <ScreenTitle title="Usage" line="Last 30 days, in credits (1 credit = Rs 1)." />
            <div className="mb-4 grid grid-cols-3 divide-x divide-boli-line rounded-xl ring-1 ring-boli-line">
                {stats.map(([k, v]) => (
                    <div key={k} className="min-w-0 px-3 py-2.5">
                        <span className="block truncate text-xs text-boli-muted">{k}</span>
                        <span className="text-lg font-semibold tabular-nums text-boli-ink">{v}</span>
                    </div>
                ))}
            </div>
            <div className="flex h-24 items-end gap-0.5 sm:gap-1">
                {SAMPLE_BARS.map((h, i) => (
                    <span key={i} className={cn("flex-1 rounded-t-sm", i === SAMPLE_USAGE.activeDays - 1 ? "bg-boli-sky" : "bg-boli-ink/15")} style={{ height: `${h}%` }} />
                ))}
            </div>
        </div>
    )
}

function TourJawaf() {
    return (
        <div className="min-w-0">
            <ScreenTitle title="Insights" line={`${SAMPLE_JAWAF.business} - last 30 days.`} />
            <div className="grid gap-2">
                {SAMPLE_JAWAF.questions.map((r) => (
                    <div key={r.q} className="flex min-w-0 items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] ring-1 ring-boli-line">
                        <span className="min-w-0 flex-1 truncate text-boli-ink">{r.q}</span>
                        <span className="hidden shrink-0 text-xs text-boli-muted sm:block">{r.asked} asked</span>
                        <span className={cn("shrink-0 text-right text-xs", r.answered ? "text-emerald-700" : "text-boli-sky-ink")}>{r.answered ? "Answered" : "Add an answer"}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}
