"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { Check } from "lucide-react"
import { Button } from "@repo/ui/components/ui/button"
import { cn } from "@repo/ui/lib/utils"
import { DISPLAY } from "@repo/brand/type"
import { Band, SectionHead } from "@/components/public/section"
import { Sheet, STEPS, type StepId } from "./yours-sheets"

/*
 * What we actually do with a model: learn the job, tune, deploy, keep it running (owner, 2026-12-21). It replaced the
 * Kura / API keys / Usage / Jawaf tour on the landing. Left: the steps on one line that fills as you read, the open one
 * saying what we need from you and what you get. Right: one business's file, sheet by sheet.
 *
 * Wide screens: the section pins while the page scrolls and each STEP_VH moves to the next sheet; pressing a step
 * scrolls to it, so the list and the scroll never disagree. Below lg nothing pins: each step sits above its own sheet,
 * in order. Reduced motion: no cross-fade, jumps instead of smooth scrolling.
 */
const STEP_VH = 55

export function Yours() {
    return (
        <Band id="yours" labelledBy="yours-title" innerClassName="lg:pb-0">
            <SectionHead kicker="What we do" id="yours-title" title="We take an open model," second="tune it, deploy it, keep it running." />
            <ol className="mt-12 grid gap-12 lg:hidden">
                {STEPS.map((s, i) => (
                    <li key={s.id} className="min-w-0">
                        <h3 className="text-[26px] leading-tight text-boli-ink" style={DISPLAY.h3}>
                            {i + 1}. {s.title}
                        </h3>
                        <p className="mt-2 text-[15px] leading-7 text-boli-text">{s.line}</p>
                        <GiveAndGet step={s} className="mt-4" />
                        <Sheet step={s.id} className="mt-5" />
                    </li>
                ))}
            </ol>
            <PinnedSteps />
        </Band>
    )
}

function GiveAndGet({ step, className }: { step: (typeof STEPS)[number]; className?: string }) {
    return (
        <dl className={cn("grid max-w-md grid-cols-[5.5rem_minmax(0,1fr)] gap-y-1.5 border-t border-boli-line pt-3 text-sm leading-6", className)}>
            <dt className="text-boli-muted">You bring</dt>
            <dd className="text-boli-ink">{step.you}</dd>
            <dt className="text-boli-muted">You get</dt>
            <dd className="text-boli-ink">{step.we}</dd>
        </dl>
    )
}

function PinnedSteps() {
    const [step, setStep] = useState<StepId>("learn")
    const trackRef = useRef<HTMLDivElement | null>(null)
    const reduce = useReducedMotion()

    const measure = useCallback(() => {
        const el = trackRef.current
        if (!el || el.offsetParent === null) return null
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
            const next = STEPS[Math.floor(p * STEPS.length)]?.id ?? "learn"
            setStep((s) => (s === next ? s : next))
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

    function go(i: number) {
        const m = measure()
        if (!m) return
        window.scrollTo({ top: m.top + ((i + 0.5) / STEPS.length) * m.span, behavior: reduce ? "auto" : "smooth" })
    }

    const index = STEPS.findIndex((s) => s.id === step)
    return (
        <div ref={trackRef} className="relative hidden lg:-mt-10 lg:block" style={{ height: `calc(100svh + ${(STEPS.length - 1) * STEP_VH}svh)` }}>
            <div className="sticky top-0 grid h-svh grid-cols-[minmax(0,5fr)_minmax(0,7fr)] items-center gap-14 pt-16">
                <ol className="relative h-[540px] content-start">
                    {STEPS.map((s, i) => {
                        const on = i === index
                        const past = i < index
                        return (
                            <li key={s.id} aria-current={on ? "step" : undefined} className="relative min-w-0 pb-7 pl-14 last:pb-0">
                                {/* The line to the next step: fills once this step has been read. */}
                                {i < STEPS.length - 1 ? (
                                    <span aria-hidden className="absolute bottom-0 left-[15px] top-8 w-px bg-boli-ink/15">
                                        <span className={cn("absolute inset-0 origin-top bg-boli-ink transition-transform duration-500 motion-reduce:transition-none", past ? "scale-y-100" : "scale-y-0")} />
                                    </span>
                                ) : null}
                                <span
                                    aria-hidden
                                    className={cn(
                                        "absolute left-0 top-0 inline-flex size-8 items-center justify-center rounded-full text-sm tabular-nums transition-colors duration-300",
                                        on || past ? "bg-boli-ink text-white" : "bg-white text-boli-muted ring-1 ring-boli-ink/15",
                                    )}
                                >
                                    {past ? <Check className="size-3.5" /> : i + 1}
                                </span>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    onClick={() => go(i)}
                                    className={cn(
                                        "h-auto min-h-8 w-full cursor-pointer justify-start whitespace-normal bg-transparent p-0 text-left leading-tight transition-[font-size,color] duration-300 hover:bg-transparent motion-reduce:transition-none",
                                        on ? "text-[32px] text-boli-ink hover:text-boli-ink" : "text-[21px] text-boli-muted hover:text-boli-muted hover:underline hover:underline-offset-4",
                                    )}
                                    style={DISPLAY.h3}
                                >
                                    {s.title}
                                </Button>
                                <div className={cn("grid transition-[grid-template-rows,opacity] duration-300 motion-reduce:transition-none", on ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0")}>
                                    <div className="overflow-hidden">
                                        <p className="max-w-md pt-2 text-[15px] leading-7 text-boli-text">{s.line}</p>
                                        <GiveAndGet step={s} className="mt-3" />
                                    </div>
                                </div>
                            </li>
                        )
                    })}
                </ol>
                {/* A sheet of paper on a small pile: the pages still to come sit behind it. */}
                <div className="relative min-w-0">
                    <span aria-hidden className="absolute inset-0 translate-x-3 translate-y-3 rounded-[22px] border border-boli-ink/10 bg-boli-sand" />
                    <span aria-hidden className="absolute inset-0 translate-x-1.5 translate-y-1.5 rounded-[22px] border border-boli-ink/10 bg-boli-ground" />
                    <AnimatePresence mode="wait" initial={false}>
                        <motion.div
                            key={step}
                            className="relative"
                            initial={reduce ? false : { opacity: 0, y: 8 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={reduce ? { opacity: 1 } : { opacity: 0, y: -6 }}
                            transition={{ duration: reduce ? 0 : 0.2, ease: [0.32, 0.72, 0, 1] }}
                        >
                            <Sheet step={step} className="min-h-[540px]" />
                        </motion.div>
                    </AnimatePresence>
                </div>
            </div>
        </div>
    )
}
