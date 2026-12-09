import { ArrowRight, Brain } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { AppLink } from "@repo/ui/components/app-link"
import { PillButton } from "@repo/brand/pill-button"
import { BOLI_CHAT, KURA, KURA_DEFAULTS, KURA_LIMITS } from "@repo/boli"
import { AppFrame, FrameSidebar } from "@/components/public/mocks/app-frame"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { SAMPLE_KURA } from "@/components/public/mocks/sample"
import { SKY_SOFT_BG, SKY_TEXT } from "@/components/public/tokens"
import { KEYS_URL, KURA_URL } from "@/lib/app-links"
import { ROUTES } from "@/lib/routes"

/*
 * Kura drawn as the real app (plan/web/site/site-redesign-hearagent.md task 5, owner 2026-12-10: "show the product, not
 * a drawing of it"): the chat in an app frame, Think mode as a reply with its steps, the settings panel. Every piece is
 * divs and spans (role="img" on the frames), the conversations are illustrative, and every default and range is read
 * from @repo/boli. Server components.
 */

/** The composer at the bottom of a Kura frame: the placeholder, the Think chip, the model and the send button. */
function Composer({ think = false }: { think?: boolean }) {
    return (
        <div className="mt-2 flex min-w-0 items-center gap-2 rounded-full bg-boli-ground py-2 pl-4 pr-2 text-[13px] text-boli-muted ring-1 ring-boli-line">
            <span className="min-w-0 flex-1 truncate">Ask in English, Nepali or both</span>
            <span
                className={cn(
                    "hidden h-7 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs sm:inline-flex",
                    think ? cn(SKY_SOFT_BG, SKY_TEXT) : "bg-white text-boli-text ring-1 ring-boli-line",
                )}
            >
                <Brain className="size-3.5" strokeWidth={1.75} /> Think
            </span>
            <span className="hidden shrink-0 font-mono text-xs text-boli-muted md:inline">{BOLI_CHAT.id}</span>
            <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-boli-ink text-white">
                <ArrowRight className="size-3.5" />
            </span>
        </div>
    )
}

/**
 * The product right under the hero, the landing Showcase's pattern: a one-line caption with the link into the app, then
 * Kura in an app frame that runs off the bottom of its band and stands on the next one.
 */
export function KuraShowcase() {
    return (
        <section aria-labelledby="kura-showcase-title" className="bg-boli-ground">
            <div className="mx-auto w-full max-w-5xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-10">
                <div data-reveal="0" className="mb-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-sm text-boli-text">
                    <h2 id="kura-showcase-title" className="text-sm font-[450] text-boli-ink">
                        {KURA.name}, in the app
                    </h2>
                    <span aria-hidden className="text-boli-muted">
                        -
                    </span>
                    <span>your chats saved on the left</span>
                    <a href={KURA_URL} className={cn("inline-flex cursor-pointer items-center gap-1 font-[450] underline-offset-4 hover:underline", SKY_TEXT)}>
                        Open {KURA.name} <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                    </a>
                </div>
                <AppFrame
                    path="/kura"
                    label={`${KURA.name} writing a formal Dashain leave email in English from a request typed in Romanized Nepali`}
                    openBottom
                    bodyClassName="grid content-start gap-3 sm:p-8"
                    sidebar={<FrameSidebar heading="Today" items={SAMPLE_KURA.history} active={SAMPLE_KURA.history[1]} />}
                >
                    <ChatBubble from="me">{SAMPLE_KURA.leaveAsk}</ChatBubble>
                    <ChatBubble>{SAMPLE_KURA.leaveAnswer}</ChatBubble>
                    <Composer />
                </AppFrame>
            </div>
        </section>
    )
}

/** Think mode as Kura shows it: the question, the steps (opened) above the reply, then the reply. */
export function ThinkFrame() {
    return (
        <AppFrame path="/kura" label="Kura working out a rice price in three steps before answering in Romanized Nepali" bodyClassName="grid content-start gap-3 sm:p-6">
            <ChatBubble from="me">2 kg chamal ko Rs 180, 5 kg ko kati?</ChatBubble>
            <div className={cn("w-full max-w-[85%] justify-self-start rounded-2xl px-4 py-3", SKY_SOFT_BG)}>
                <p className={cn("flex items-center gap-1.5 text-xs", SKY_TEXT)}>
                    <Brain strokeWidth={1.75} className="size-3.5" /> Thought in 3 steps
                </p>
                <ol className="mt-2 grid gap-1 text-[13px] leading-5 text-boli-text">
                    <li>1. 2 kg = Rs 180, so 1 kg = Rs 90.</li>
                    <li>2. 5 kg = 5 x 90.</li>
                    <li>3. 5 x 90 = 450.</li>
                </ol>
            </div>
            <ChatBubble>5 kg chamal ko Rs 450 parcha.</ChatBubble>
            <Composer think />
        </AppFrame>
    )
}

/** Where a default sits in its range, as a percentage of the slider. */
function at(value: number, range: { min: number; max: number }): number {
    return Math.round(((value - range.min) / (range.max - range.min)) * 100)
}

const SLIDERS: readonly { name: string; value: string; pct: number; low: string; high: string }[] = [
    { name: "Temperature", value: String(KURA_DEFAULTS.temperature), pct: at(KURA_DEFAULTS.temperature, KURA_LIMITS.temperature), low: "Steady", high: "Varied" },
    { name: "Max tokens", value: KURA_DEFAULTS.maxTokens.toLocaleString("en-US"), pct: at(KURA_DEFAULTS.maxTokens, KURA_LIMITS.maxTokens), low: "Short", high: "Long, thinking included" },
    { name: "Top-p", value: String(KURA_DEFAULTS.topP), pct: at(KURA_DEFAULTS.topP, KURA_LIMITS.topP), low: "Narrow", high: "Wide" },
    { name: "Top-k", value: String(KURA_DEFAULTS.topK), pct: at(KURA_DEFAULTS.topK, KURA_LIMITS.topK), low: "Few words", high: "Many" },
]

export const CARD_SHADOW = "shadow-[0_1px_2px_rgba(20,20,20,0.05),0_18px_40px_-24px_rgba(20,20,20,0.3)]"

/** The settings panel beside the chat, at its defaults. The two links under it are real links (key, quickstart). */
export function SettingsCard() {
    return (
        <div data-reveal="1" className={cn("min-w-0 rounded-[22px] bg-white p-5 font-sans ring-1 ring-boli-line sm:p-6", CARD_SHADOW)}>
            <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-[450] text-boli-ink">Settings</p>
                <span className="text-xs text-boli-muted">Defaults</span>
            </div>
            <div aria-hidden className="mt-4 grid gap-1.5">
                <p className="text-xs text-boli-muted">Instructions</p>
                <p className="truncate rounded-2xl bg-boli-ground px-3 py-2 text-xs text-boli-ink">Boli&apos;s default - short replies, in your script</p>
            </div>
            <div className="mt-4 grid gap-3.5">
                {SLIDERS.map((s) => (
                    <div key={s.name} className="grid gap-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                            <p className="text-xs text-boli-ink">{s.name}</p>
                            <p className="font-mono text-xs text-boli-muted">{s.value}</p>
                        </div>
                        <span aria-hidden className="relative block h-1.5 rounded-full bg-boli-ground ring-1 ring-boli-line">
                            <span className="absolute inset-y-0 left-0 rounded-full bg-boli-sky" style={{ width: `${s.pct}%` }} />
                            <span className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-boli-sky bg-white" style={{ left: `${s.pct}%` }} />
                        </span>
                        <div className="flex justify-between gap-2 text-xs text-boli-muted">
                            <span>{s.low}</span>
                            <span className="truncate">{s.high}</span>
                        </div>
                    </div>
                ))}
            </div>
            <div className="mt-5 flex flex-wrap gap-2">
                <PillButton asChild size="sm">
                    <a href={KEYS_URL}>
                        Get an API key <ArrowRight aria-hidden />
                    </a>
                </PillButton>
                <PillButton asChild size="sm" variant="secondary">
                    <AppLink href={ROUTES.doc("quickstart")}>Quickstart</AppLink>
                </PillButton>
            </div>
        </div>
    )
}

/** A compact Kura chat for the /products card: one Romanized request and its answer, no sidebar. */
export function KuraCardFrame() {
    return (
        <AppFrame path="/kura" label={`${KURA.name} answering a meeting-agenda request in Romanized Nepali`} bodyClassName="grid content-start gap-2.5 sm:p-5">
            <ChatBubble from="me">{SAMPLE_KURA.ask}</ChatBubble>
            <ChatBubble>
                {SAMPLE_KURA.answer.slice(0, 3).map((l, i) => (
                    <span key={l} className={i === 0 ? "block" : "block pl-1"}>
                        {l}
                    </span>
                ))}
            </ChatBubble>
        </AppFrame>
    )
}
