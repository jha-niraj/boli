"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Copy, KeyRound } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { Segmented } from "@repo/brand/segmented"
import { KURA, RATE_LIMIT_PER_MIN } from "@repo/boli"
import { AppFrame, FrameSidebar, ScreenTitle } from "./app-frame"
import { ChatBubble } from "./chat-bubble"
import { SAMPLE_BARS, SAMPLE_JAWAF, SAMPLE_KEYS, SAMPLE_KURA, SAMPLE_USAGE } from "./sample"

/*
 * The product tour (owner pick, 2026-12-10): one big app frame and a Segmented switch for Kura, API keys, Usage and
 * Jawaf. Used by the landing ("The app") and /products ("One account") - ONE component, so both behave the same.
 *
 * Scroll-driven (owner review, 2026-12-10: "we scroll through like every tab"): the tour sits in a tall track and pins
 * (sticky) while the page scrolls; each STEP_VH of scroll moves to the next screen. Pressing a tab scrolls the page to
 * that screen's step, so the switch and the scroll never disagree. Reduced motion: no cross-fade, jumps instead of
 * smooth scrolling. Every screen is a drawing (divs and spans); illustrative data from ./sample.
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

/** Scroll per screen, in viewport heights: enough to read a screen, short enough not to feel like a wall. */
const STEP_VH = 60

export function ProductTour({ className }: { className?: string }) {
    const [tab, setTab] = useState<TourTab>("kura")
    const trackRef = useRef<HTMLDivElement | null>(null)
    const reduce = useReducedMotion()
    const current = TABS[tab]

    /** The track's scrollable distance and where it starts on the page. */
    const measure = useCallback(() => {
        const el = trackRef.current
        if (!el) return null
        const rect = el.getBoundingClientRect()
        return { top: rect.top + window.scrollY, span: Math.max(1, rect.height - window.innerHeight), rectTop: rect.top }
    }, [])

    useEffect(() => {
        let frame = 0
        const update = () => {
            frame = 0
            const m = measure()
            if (!m) return
            const p = Math.min(0.9999, Math.max(0, -m.rectTop / m.span))
            const next = ORDER[Math.floor(p * ORDER.length)] ?? "kura"
            setTab((t) => (t === next ? t : next))
        }
        const onScroll = () => {
            if (!frame) frame = requestAnimationFrame(update)
        }
        update()
        window.addEventListener("scroll", onScroll, { passive: true })
        window.addEventListener("resize", onScroll)
        return () => {
            window.removeEventListener("scroll", onScroll)
            window.removeEventListener("resize", onScroll)
            if (frame) cancelAnimationFrame(frame)
        }
    }, [measure])

    /** A tab press scrolls to the middle of that screen's step (the scroll listener then sets the tab). */
    function go(next: TourTab) {
        const m = measure()
        setTab(next)
        if (!m) return
        const i = ORDER.indexOf(next)
        window.scrollTo({ top: m.top + ((i + 0.5) / ORDER.length) * m.span, behavior: reduce ? "auto" : "smooth" })
    }

    const index = ORDER.indexOf(tab)
    return (
        <div ref={trackRef} className={cn("relative", className)} style={{ height: `calc(100svh + ${(ORDER.length - 1) * STEP_VH}svh)` }}>
            <div className="sticky top-0 flex h-svh min-w-0 flex-col items-center justify-center gap-5 pb-6 pt-20 sm:gap-6">
                <Segmented label="Product tour" value={tab} onValueChange={go} options={ORDER.map((t) => ({ value: t, label: TABS[t].label }))} className="max-w-full" />
                <AppFrame
                    path={current.path}
                    label={current.frame}
                    className="max-w-5xl"
                    bodyClassName="relative min-h-[360px] sm:min-h-[420px] sm:p-8 lg:min-h-[460px]"
                    sidebar={<FrameSidebar items={ORDER.map((t) => TABS[t].label)} active={current.label} />}
                >
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={tab}
                            initial={reduce ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduce ? { opacity: 1 } : { opacity: 0, y: -6 }}
                            transition={{ duration: reduce ? 0 : 0.22, ease: [0.32, 0.72, 0, 1] }}
                        >
                            {tab === "kura" ? <TourKura /> : tab === "keys" ? <TourKeys /> : tab === "usage" ? <TourUsage /> : <TourJawaf />}
                        </motion.div>
                    </AnimatePresence>
                </AppFrame>
                <div className="grid justify-items-center gap-3">
                    <p aria-live="polite" className="max-w-xl text-center text-sm text-boli-text sm:text-[15px]">
                        {current.caption}
                    </p>
                    {/* Where you are in the tour: one short bar per screen, the passed ones filled. */}
                    <span aria-hidden className="flex items-center gap-1.5">
                        {ORDER.map((t, i) => (
                            <span key={t} className={cn("h-1 rounded-full transition-all duration-300", i === index ? "w-8 bg-boli-ink" : i < index ? "w-4 bg-boli-ink/40" : "w-4 bg-boli-ink/15")} />
                        ))}
                    </span>
                </div>
            </div>
        </div>
    )
}

function TourKura() {
    return (
        <div className="grid gap-4">
            <ChatBubble from="me">{SAMPLE_KURA.leaveAsk}</ChatBubble>
            <ChatBubble>{SAMPLE_KURA.leaveAnswer}</ChatBubble>
            <ChatBubble from="me">{SAMPLE_KURA.ask}</ChatBubble>
            <ChatBubble>{SAMPLE_KURA.answer.join(" ")}</ChatBubble>
        </div>
    )
}

function TourKeys() {
    return (
        <div className="min-w-0">
            <ScreenTitle title="API keys" line="Use them with any OpenAI SDK." />
            <div className="divide-y divide-boli-line rounded-xl ring-1 ring-boli-line">
                {SAMPLE_KEYS.map((k) => (
                    <div key={k.name} className="flex min-w-0 items-center gap-3 px-4 py-3.5 text-sm">
                        <KeyRound aria-hidden className="size-4 shrink-0 text-boli-muted" />
                        <span className="w-20 shrink-0 truncate text-boli-ink sm:w-24">{k.name}</span>
                        <span className="min-w-0 flex-1 truncate font-mono text-xs text-boli-text">{k.key}</span>
                        <span className="hidden shrink-0 text-xs text-boli-muted sm:block">{k.used}</span>
                        <Copy aria-hidden className="size-3.5 shrink-0 text-boli-muted" />
                    </div>
                ))}
            </div>
            <p className="mt-4 text-sm text-boli-muted">{RATE_LIMIT_PER_MIN} requests a minute per account, shared by every key.</p>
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
                    <div key={k} className="min-w-0 px-4 py-3.5">
                        <span className="block truncate text-xs text-boli-muted">{k}</span>
                        <span className="text-xl font-semibold tabular-nums text-boli-ink sm:text-2xl">{v}</span>
                    </div>
                ))}
            </div>
            <div className="flex h-40 items-end gap-0.5 sm:h-52 sm:gap-1">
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
            <div className="grid gap-2.5">
                {SAMPLE_JAWAF.questions.map((r) => (
                    <div key={r.q} className="flex min-w-0 items-center gap-3 rounded-xl px-4 py-3.5 text-sm ring-1 ring-boli-line">
                        <span className="min-w-0 flex-1 truncate text-boli-ink">{r.q}</span>
                        <span className="hidden shrink-0 text-xs text-boli-muted sm:block">{r.asked} asked</span>
                        <span className={cn("shrink-0 text-right text-xs", r.answered ? "text-emerald-700" : "text-boli-sky-ink")}>{r.answered ? "Answered" : "Add an answer"}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}
