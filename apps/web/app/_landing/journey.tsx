"use client"

import { useEffect, useRef, useState } from "react"
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll } from "framer-motion"
import { Button } from "@repo/ui/components/ui/button"
import { cn } from "@repo/ui/lib/utils"
import { BoliMark } from "@repo/brand/boli-mark"
import { DhakaStrip } from "@repo/brand/dhaka-strip"
import { ArtRoot } from "@repo/brand/art/art-root"
import { DISPLAY } from "@repo/brand/type"
import { BOLI_CHAT } from "@repo/boli"
import { Band, SectionHead } from "@/components/public/section"

/*
 * "What we do" (plan/web/site/landing-clay.md): the landing's four steps with the same words, told by ONE
 * object the way Dailo Krishi's jar tells its story - an example model card for a finance company that changes as the
 * page scrolls: a plain open model, learning from the company's messages, tuned (it takes the company's name), deployed
 * in one of four places, then running and sorting messages to the right desk. Light and warm, Fraunces, no colour
 * change between steps (owner, 2026-12-21: serious, no blue grounds).
 *
 * The track is STEP_VH per step; its stage sticks while the page scrolls. Pressing a step in the list scrolls to it.
 * Reduced motion: nothing sticks - each step sits beside its own card state, in order.
 */

const STEP_VH = 70

/** The four steps (owner, 2026-12-21): what the business brings and what it gets at each. */
type StepId = "learn" | "tune" | "deploy" | "run"

const STEPS: readonly { id: StepId; title: string; line: string; you: string; we: string; sheet: string }[] = [
    {
        id: "learn",
        title: "Learn the job",
        line: "One job, done the way your best person does it.",
        you: "Past examples, with the right answer for each",
        we: "A clear test the model has to pass",
        sheet: "The job: four customer complaints, each marked with the team it belongs to and whether it is urgent",
    },
    {
        id: "tune",
        title: "Tune an open model",
        line: "We train it on your examples, then try it on ones it has never seen.",
        you: "Someone who can tell right from wrong",
        we: "Every answer, with every mistake marked",
        sheet: "Before and after tuning: three complaints, with one still wrong and going back into the tuning",
    },
    {
        id: "deploy",
        title: "Deploy it where you choose",
        line: "On Boli, in your cloud account, or on a server in your building. Your software calls it through one API.",
        you: "The place, and who may reach it",
        we: "Setup, testing and the connection to your tools",
        sheet: "The deployment: the service desk, the model and the staff check all inside the company's own building",
    },
    {
        id: "run",
        title: "Keep it running",
        line: "Work changes, so the model is checked, tuned again and updated. The last version stays ready.",
        you: "A few minutes checking what it was unsure about",
        we: "Updates, a record of every answer, and a way back",
        sheet: "This week: the version that is live, the one kept ready, and a record of what the model decided",
    },
]

type Phase = 0 | 1 | 2 | 3 | 4

export function Journey() {
    const reduce = useReducedMotion()
    return (
        <Band id="yours" labelledBy="yours-title" innerClassName="pb-10 sm:pb-12 lg:pb-12">
            <SectionHead kicker="What we do" id="yours-title" title="We take an open model," second="tune it, deploy it, keep it running." />
            {reduce ? <StillSteps /> : <MovingSteps />}
        </Band>
    )
}

function MovingSteps() {
    const ref = useRef<HTMLDivElement | null>(null)
    const [phase, setPhase] = useState<Phase>(0)
    const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] })

    useMotionValueEvent(scrollYProgress, "change", (v) => {
        const next = (v < 0.02 ? 0 : Math.min(4, 1 + Math.floor(v * 4))) as Phase
        setPhase((p) => (p === next ? p : next))
    })

    const goTo = (i: number) => {
        const el = ref.current
        if (!el) return
        const top = el.getBoundingClientRect().top + window.scrollY
        const span = el.offsetHeight - window.innerHeight
        window.scrollTo({ top: top + span * ((i + 0.5) / 4), behavior: "smooth" })
    }

    const step = Math.max(0, phase - 1)
    return (
        <div ref={ref} className="relative mt-6" style={{ height: `${STEPS.length * STEP_VH + 15}svh` }}>
            {/*
             * From lg up the stage is only as tall as its content and sticks about centred (top = half the screen less
             * half the stage), so it starts right under the heading instead of centred in a screen-tall box below it.
             */}
            <div className="sticky top-0 grid h-[100svh] content-center items-center gap-16 py-16 lg:top-[max(1.5rem,calc(50svh-15rem))] lg:h-auto lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:content-start lg:gap-16 lg:pb-14 lg:pt-8">
                <div className="order-2 min-w-0 lg:order-1">
                    <ol className="hidden gap-1 lg:grid">
                        {STEPS.map((s, i) => (
                            <li key={s.id}>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    aria-current={phase > 0 && i === step ? "step" : undefined}
                                    onClick={() => goTo(i)}
                                    className={cn(
                                        "h-auto w-full cursor-pointer justify-start gap-4 whitespace-normal bg-transparent px-0 py-2 text-left text-[26px] leading-tight transition-colors duration-300 hover:bg-transparent",
                                        phase > 0 && i === step ? "text-boli-ink hover:text-boli-ink" : "text-boli-ink/30 hover:text-boli-ink/60",
                                    )}
                                    style={DISPLAY.h3}
                                >
                                    <span className="w-6 shrink-0 font-sans text-sm tabular-nums">{i + 1}</span>
                                    {s.title}
                                </Button>
                            </li>
                        ))}
                    </ol>
                    <div className="lg:mt-6 lg:border-t lg:border-boli-line lg:pt-6">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={step}
                                initial={{ opacity: 0, y: 12 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, y: -8 }}
                                transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                            >
                                <StepWords index={step} />
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </div>
                <div className="order-1 flex justify-center lg:order-2">
                    <ModelCard phase={phase} />
                </div>
            </div>
        </div>
    )
}

function StepWords({ index, titled = false }: { index: number; titled?: boolean }) {
    const s = STEPS[index]!
    return (
        <div className="max-w-lg">
            <h3 className={cn("text-[28px] leading-tight text-boli-ink", !titled && "lg:hidden")} style={DISPLAY.h3}>
                {index + 1}. {s.title}
            </h3>
            <p className={cn("mt-2 text-[15px] leading-7 text-boli-text lg:text-base", !titled && "lg:mt-0")}>{s.line}</p>
            <dl className="mt-4 grid grid-cols-[5.5rem_minmax(0,1fr)] gap-y-1.5 text-sm leading-6">
                <dt className="text-boli-muted">You bring</dt>
                <dd className="text-boli-ink">{s.you}</dd>
                <dt className="text-boli-muted">You get</dt>
                <dd className="text-boli-ink">{s.we}</dd>
            </dl>
        </div>
    )
}

/* ---------------------------------------------------------------- the model card ------------------------------- */

const LABEL: Record<Phase, string> = {
    0: "Open model",
    1: "Learning the job",
    2: "Tuned for this company",
    3: "Deployed",
    4: "Running",
}

const MESSAGES = ["card block bhayo, k garne?", "EMI kati baki cha?", "loan ko status?"] as const
const DESKS = [
    { tag: "Card", desk: "Card desk" },
    { tag: "Fraud", desk: "Fraud desk, urgent" },
    { tag: "Loan", desk: "Loan desk" },
] as const
const PLACES = ["Boli", "Your own", "Your cloud", "Your server"] as const

function ModelCard({ phase }: { phase: Phase }) {
    const tuned = phase >= 2
    return (
        <div role="img" aria-label={`An example model for a finance company. ${LABEL[phase]}.`} className="relative">
            <AnimatePresence>{phase === 1 ? <Incoming /> : null}</AnimatePresence>
            <motion.div
                animate={{ y: phase === 3 ? -10 : 0, rotate: phase === 0 ? -2 : 0 }}
                transition={{ type: "spring", stiffness: 120, damping: 18 }}
                className="relative w-[260px] overflow-hidden rounded-[22px] border border-boli-ink/10 bg-white shadow-[0_30px_60px_-40px_rgba(20,40,70,0.45)] sm:w-[300px]"
            >
                <motion.div initial={false} animate={{ opacity: tuned ? 1 : 0 }}>
                    <ArtRoot>
                        <DhakaStrip tone="sky" scale={1.5} />
                    </ArtRoot>
                </motion.div>
                <div className="flex flex-col items-center px-6 pb-6 pt-4 text-center">
                    <div className="flex w-full items-center justify-between text-xs text-boli-muted">
                        <BoliMark className="h-3.5 w-auto" />
                        <span>Example</span>
                    </div>
                    <Cube phase={phase} />
                    <AnimatePresence mode="wait">
                        <motion.p
                            key={tuned ? "tuned" : "open"}
                            initial={{ opacity: 0, y: 6 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -6 }}
                            className="mt-1 text-[24px] leading-none text-boli-ink"
                            style={DISPLAY.card}
                        >
                            {tuned ? "Namuna Finance" : BOLI_CHAT.label}
                        </motion.p>
                    </AnimatePresence>
                    <p className="mt-2.5 inline-flex h-6 items-center gap-1.5 rounded-full bg-boli-ground px-2.5 text-xs text-boli-text ring-1 ring-boli-line">
                        <span aria-hidden className={cn("size-1.5 rounded-full", phase === 4 ? "bg-emerald-600" : tuned ? "bg-boli-sky" : "bg-boli-muted")} />
                        {LABEL[phase]}
                    </p>
                    <div className="mt-4 h-[76px] w-full">
                        <AnimatePresence mode="wait">
                            <motion.div key={phase} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="h-full">
                                <CardFoot phase={phase} />
                            </motion.div>
                        </AnimatePresence>
                    </div>
                </div>
            </motion.div>
            <AnimatePresence>{phase === 3 ? <Places /> : null}</AnimatePresence>
            <AnimatePresence>{phase === 4 ? <Outgoing /> : null}</AnimatePresence>
        </div>
    )
}

/**
 * The model itself, the clay cube (owner, 2026-12-21): matte grey while it is anyone's model, glowing sky once it is
 * tuned (the two pictures cross-fade), breathing while it runs. Both sit on white, like the card.
 */
function Cube({ phase }: { phase: Phase }) {
    const tuned = phase >= 2
    return (
        <motion.div
            animate={{ scale: phase === 4 ? [1, 1.04, 1] : 1 }}
            transition={phase === 4 ? { duration: 2.4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.4 }}
            className="relative mt-2 size-36 sm:size-40"
        >
            <img src="/clay/cube-open.webp" alt="" width={1024} height={1024} decoding="async" className="absolute inset-0 h-full w-full" />
            <motion.img
                src="/clay/cube-tuned.webp"
                alt=""
                width={1024}
                height={1024}
                decoding="async"
                initial={false}
                animate={{ opacity: tuned ? 1 : 0 }}
                transition={{ duration: 0.7, ease: "easeInOut" }}
                className="absolute inset-0 h-full w-full"
            />
        </motion.div>
    )
}

function CardFoot({ phase }: { phase: Phase }) {
    if (phase === 0) return <Foot lines={["Open weights", "Anyone can run it"]} />
    if (phase === 1) return <Foot lines={["Past messages, with the right answer", "A test it has to pass"]} />
    if (phase === 2)
        return (
            <div className="flex h-full flex-col justify-center gap-2 text-left">
                <span className="text-xs text-boli-muted">Tuning on the company's examples</span>
                <span className="h-1.5 w-full overflow-hidden rounded-full bg-boli-ink/10">
                    <motion.span className="block h-full rounded-full bg-boli-sky" initial={{ width: "8%" }} animate={{ width: "100%" }} transition={{ duration: 1.6, ease: "easeInOut" }} />
                </span>
                <span className="text-xs text-boli-muted">Then tried on ones it has never seen</span>
            </div>
        )
    if (phase === 3) return <Foot lines={["One API for the company's software", "Only its own people can reach it"]} />
    return <Foot lines={["Checked every week", "The last version kept ready"]} />
}

function Foot({ lines }: { lines: readonly string[] }) {
    return (
        <ul className="flex h-full flex-col justify-center gap-1 text-sm text-boli-text">
            {lines.map((l) => (
                <li key={l}>{l}</li>
            ))}
        </ul>
    )
}

/** Learn: the company's own messages fly into the card. */
function Incoming() {
    return (
        <div aria-hidden className="pointer-events-none absolute -left-4 top-[46%] z-20 flex flex-col gap-3 sm:-left-[170px] sm:top-10 sm:gap-4">
            {MESSAGES.map((m, i) => (
                <motion.span
                    key={m}
                    initial={{ opacity: 0, x: -30 }}
                    animate={{ opacity: [0, 1, 1, 0], x: [-30, 0, 50, 90] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 2.6, delay: i * 0.45, repeat: Infinity, repeatDelay: 0.6, ease: "easeInOut" }}
                    className="w-max rounded-2xl rounded-bl-md bg-white px-3 py-2 text-xs text-boli-ink shadow-sm ring-1 ring-boli-line"
                >
                    {m}
                </motion.span>
            ))}
        </div>
    )
}

/** Deploy: the four places it can run, the card standing on one of them. */
function Places() {
    const [at, setAt] = useState(0)
    useEffect(() => {
        const t = window.setInterval(() => setAt((a) => (a + 1) % PLACES.length), 1200)
        return () => window.clearInterval(t)
    }, [])
    return (
        <motion.ul
            aria-hidden
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            className="absolute -bottom-12 left-1/2 flex w-max -translate-x-1/2 gap-1 rounded-full bg-white p-1 shadow-sm ring-1 ring-boli-line"
        >
            {PLACES.map((p, i) => (
                <li key={p} className={cn("rounded-full px-3 py-1.5 text-xs transition-colors duration-300", i === at ? "bg-boli-ink text-white" : "text-boli-text")}>
                    {p}
                </li>
            ))}
        </motion.ul>
    )
}

/** Run: each message leaves sorted to its desk. */
function Outgoing() {
    return (
        <div aria-hidden className="pointer-events-none absolute -right-4 top-[46%] z-20 flex flex-col items-end gap-3 sm:-right-[190px] sm:top-12 sm:items-start sm:gap-4">
            {DESKS.map((d, i) => (
                <motion.span
                    key={d.tag}
                    initial={{ opacity: 0, x: -24 }}
                    animate={{ opacity: [0, 1, 1, 0], x: [-24, 0, 24, 48] }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 2.8, delay: i * 0.5, repeat: Infinity, repeatDelay: 0.5, ease: "easeInOut" }}
                    className="flex w-max items-center gap-2 rounded-2xl rounded-br-md bg-white px-3 py-2 text-xs text-boli-ink shadow-sm ring-1 ring-boli-line"
                >
                    <span className="rounded-full bg-boli-sky-soft px-2 py-0.5 text-boli-sky-ink">{d.tag}</span>
                    {d.desk}
                </motion.span>
            ))}
        </div>
    )
}

/* ---------------------------------------------------------------- reduced motion -------------------------------- */

function StillSteps() {
    return (
        <ol className="mt-12 grid gap-16 pb-10">
            {STEPS.map((s, i) => (
                <li key={s.id} className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)] lg:gap-16">
                    <StepWords index={i} titled />
                    <div className="flex justify-center py-6">
                        <ModelCard phase={(i + 1) as Phase} />
                    </div>
                </li>
            ))}
        </ol>
    )
}
