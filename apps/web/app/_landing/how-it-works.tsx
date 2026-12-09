import { Check, Sparkles } from "lucide-react"
import { API_KEY_PREFIX, API_PATHS, WELCOME_CREDITS } from "@repo/boli"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { StepCard } from "@/components/public/mocks/step-card"
import { Band, revealStep, SectionHead } from "@/components/public/section"

/*
 * How it works for a developer (owner pick, 2026-12-10, idea block 5): three steps, each with its own small screen -
 * the welcome credits landing, a key copied once, a first answer from /v1. Replaced the four pixel step panels
 * (components/public/steps-panels.tsx stays for other pages). Numbers from @repo/boli.
 */
export function HowItWorks() {
    return (
        <Band id="how" tone="white" labelledBy="how-title">
            <SectionHead align="center" kicker="How it works" id="how-title" title="A key in a minute." second="Then it just answers." />
            <ol className="mt-12 grid gap-3 sm:mt-14 md:grid-cols-3">
                <StepCard reveal={revealStep(0)} n={1} title="Sign up" line={`Email or Google. ${WELCOME_CREDITS} credits land in your account once you verify.`}>
                    <span className="inline-flex max-w-full items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm text-boli-ink ring-1 ring-boli-line">
                        <Sparkles className="size-4 shrink-0 text-boli-sky-ink" />
                        <span className="truncate">{WELCOME_CREDITS} free credits added</span>
                    </span>
                </StepCard>
                <StepCard reveal={revealStep(1)} n={2} title="Create a key" line="Name it, copy it once, keep it on your server.">
                    <span className="flex w-full max-w-[240px] items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 ring-1 ring-boli-line">
                        <span className="min-w-0 truncate font-mono text-xs text-boli-ink">{API_KEY_PREFIX}9f2c...</span>
                        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-emerald-700">
                            <Check className="size-3.5" /> Copied
                        </span>
                    </span>
                </StepCard>
                <StepCard reveal={revealStep(2)} n={3} title="Call /v1" line="Any OpenAI SDK. Ask in Nepali, get Nepali back.">
                    <span className="grid w-full max-w-[260px] gap-2">
                        <span className="truncate font-mono text-xs text-boli-muted">POST {API_PATHS.chatCompletions}</span>
                        <ChatBubble className="max-w-full">Namaste! K maddat garna sakchhu?</ChatBubble>
                    </span>
                </StepCard>
            </ol>
        </Band>
    )
}
