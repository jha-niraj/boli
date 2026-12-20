"use client"

import { useEffect, useRef, useState } from "react"
import { useInView, useReducedMotion } from "framer-motion"
import { Check, Sparkles } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { API_KEY_PREFIX, API_PATHS, WELCOME_CREDITS } from "@repo/boli"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { StepCard } from "@/components/public/mocks/step-card"
import { revealStep } from "@/components/public/section"

/*
 * The three "key in a minute" steps, played once as one story each time they scroll into view (owner, 2026-12-21: "make
 * some animation here"): an email is typed and verified, the credits count up, a key writes itself and is copied, a
 * question goes out and the answer comes back. It plays once and rests on the finished screens - nothing loops beside
 * text. The server draws the finished state, and reduced motion keeps it. Boxes hold their size, so nothing shifts.
 */
const PHASES = [
    { id: "email", ms: 1000 },
    { id: "credits", ms: 1000 },
    { id: "key", ms: 900 },
    { id: "copied", ms: 700 },
    { id: "ask", ms: 900 },
    { id: "wait", ms: 900 },
    { id: "answer", ms: 900 },
] as const
type PhaseId = (typeof PHASES)[number]["id"]
const DONE = PHASES.length

const EMAIL = "sita@namuna.com.np"
const KEY = `${API_KEY_PREFIX}9f2c...`
const QUESTION = "Namaste!"
const ANSWER = "Namaste! K maddat garna sakchhu?"

export function KeySteps({ className }: { className?: string }) {
    const ref = useRef<HTMLOListElement | null>(null)
    const inView = useInView(ref, { amount: 0.4 })
    const reduce = useReducedMotion()
    const [phase, setPhase] = useState<number>(DONE)

    useEffect(() => {
        if (reduce || !inView) {
            setPhase(DONE)
            return
        }
        setPhase(0)
        let at = 0
        const timers = PHASES.map((p, i) => {
            at += p.ms
            return window.setTimeout(() => setPhase(i + 1), at)
        })
        return () => timers.forEach((t) => window.clearTimeout(t))
    }, [inView, reduce])

    /** 0 before a phase starts, 1 while it plays, 2 once it is over. */
    const at = (id: PhaseId): 0 | 1 | 2 => {
        const i = PHASES.findIndex((p) => p.id === id)
        return phase < i ? 0 : phase === i ? 1 : 2
    }
    const show = (on: boolean) => cn("transition-[opacity,transform] duration-300 motion-reduce:transition-none", on ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0")
    const box = "flex w-full max-w-[250px] items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 ring-1 ring-boli-line"

    return (
        <ol ref={ref} className={cn("grid gap-3 md:grid-cols-3", className)}>
            <StepCard reveal={revealStep(0)} n={1} title="Sign up" line={`Email or Google. ${WELCOME_CREDITS} credits land in your account once you verify.`}>
                <span className="grid w-full justify-items-center gap-2">
                    <span className={box}>
                        <span className="min-w-0 truncate text-[13px] text-boli-ink">
                            <Typed text={EMAIL} state={at("email")} />
                        </span>
                        <Check className={cn("size-3.5 shrink-0 text-emerald-700", show(at("email") === 2))} />
                    </span>
                    <span className={cn("inline-flex items-center gap-2 text-[13px] text-boli-ink", show(at("credits") > 0))}>
                        <Sparkles className="size-3.5 shrink-0 text-boli-sky-ink" />
                        <span className="tabular-nums">
                            <Count to={WELCOME_CREDITS} state={at("credits")} /> free credits added
                        </span>
                    </span>
                </span>
            </StepCard>
            <StepCard reveal={revealStep(1)} n={2} title="Create a key" line="Name it, copy it once, keep it on your server.">
                <span className={box}>
                    <span className="min-w-0 truncate font-mono text-xs text-boli-ink">
                        <Typed text={KEY} state={at("key")} />
                    </span>
                    <span className={cn("inline-flex shrink-0 items-center gap-1 text-xs text-emerald-700", show(at("copied") > 0))}>
                        <Check className="size-3.5" /> Copied
                    </span>
                </span>
            </StepCard>
            <StepCard reveal={revealStep(2)} n={3} title="Call /v1" line="Any OpenAI SDK. Ask in Nepali, get Nepali back.">
                <span className="grid w-full max-w-[270px] gap-1.5">
                    <span className="truncate font-mono text-xs text-boli-muted">POST {API_PATHS.chatCompletions}</span>
                    <ChatBubble from="me" className={cn("max-w-full px-3 py-1.5 text-[13px] leading-5", show(at("ask") > 0))}>
                        {QUESTION}
                    </ChatBubble>
                    <ChatBubble className={cn("max-w-full bg-white px-3 py-1.5 text-[13px] leading-5", show(at("wait") > 0))}>
                        {at("wait") === 1 ? <Dots /> : <Typed text={ANSWER} state={at("answer")} />}
                    </ChatBubble>
                </span>
            </StepCard>
        </ol>
    )
}

/** 0 to 1 over `ms` while `state` is 1; 0 before, 1 after. */
function useProgress(state: 0 | 1 | 2, ms: number): number {
    const [p, setP] = useState(1)
    useEffect(() => {
        if (state !== 1) return
        let frame = 0
        const start = performance.now()
        const tick = (now: number) => {
            const next = Math.min(1, (now - start) / ms)
            setP(next)
            if (next < 1) frame = requestAnimationFrame(tick)
        }
        setP(0)
        frame = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(frame)
    }, [state, ms])
    return state === 0 ? 0 : state === 2 ? 1 : p
}

/** Text that writes itself; the unwritten part is there but invisible, so the box never changes width. */
function Typed({ text, state }: { text: string; state: 0 | 1 | 2 }) {
    const n = Math.round(useProgress(state, 750) * text.length)
    return (
        <>
            {text.slice(0, n)}
            <span className="opacity-0">{text.slice(n)}</span>
        </>
    )
}

function Count({ to, state }: { to: number; state: 0 | 1 | 2 }) {
    return <>{Math.round(useProgress(state, 700) * to)}</>
}

function Dots() {
    return (
        <span className="inline-flex h-5 items-center gap-1">
            {[0, 1, 2].map((i) => (
                <span key={i} className="size-1.5 animate-pulse rounded-full bg-boli-muted" style={{ animationDelay: `${i * 160}ms` }} />
            ))}
        </span>
    )
}
