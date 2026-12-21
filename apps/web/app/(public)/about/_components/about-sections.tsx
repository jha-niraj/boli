import type { ReactNode } from "react"
import { Banknote, Check, Cpu, KeyRound, Store, X } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { ArtRoot } from "@repo/brand/art/art-root"
import { TeamPortrait } from "@repo/brand/art/team/team"
import type { TeamRole } from "@repo/brand/art/team/portraits"
import { PixelVignette } from "@repo/brand/art/vignettes/vignette"
import { DISPLAY } from "@repo/brand/type"
import { API_KEY_PREFIX, BOLI_CHAT, KURA, RATE_LIMIT_PER_MIN, WELCOME_CREDITS } from "@repo/boli"
import { AppFrame, FrameSidebar } from "@/components/public/mocks/app-frame"
import { BentoCard } from "@/components/public/mocks/bento-card"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { SAMPLE_KURA } from "@/components/public/mocks/sample"
import { ClaySlot, type ClayPicture } from "@/components/public/clay-slot"
import { Band, revealStep, SectionHead } from "@/components/public/section"
import { StoryPanels } from "@/components/public/story-panels"
import { SKY_SOFT_BG, SKY_TEXT, WARM_SOFT_BG } from "@/components/public/tokens"
import { CHECKS, DECISIONS, MARK_LABEL, PAINS, PRINCIPLES, ROADMAP, TYPED, type Mark } from "./about-data"

/*
 * The About page's sections (owner, 2026-12-10: "perfectly show the story", same patterns as the new landing). Every
 * title is two lines with an italic second line (SectionHead); visuals are the four pixel story panels (moved here from
 * the landing) and real-UI drawings of what is true about Boli today. Bands alternate after the ground hero: white,
 * ground, white, ... - each section takes its `tone` from the page so the rhythm survives the team flag.
 */

type Tone = "ground" | "white"

/** The centrepiece: the four self-drawing story panels (the gap -> models need running -> Boli runs them -> anyone builds). */
export function StoryBand({ tone }: { tone: Tone }) {
    return (
        <Band id="story" tone={tone} labelledBy="story-title">
            <SectionHead
                align="center"
                kicker="The story"
                id="story-title"
                title="Why Boli exists,"
                second="in four pictures."
                lead="Romanized Nepali, English, both in one line - and until now, no open model you could simply call."
            />
            <ArtRoot>
                <StoryPanels className="mt-12 sm:mt-14" />
            </ArtRoot>
        </Band>
    )
}

/** Chapter one: how Nepal types, drawn as the same question typed three ways. */
export function ProblemBand({ tone }: { tone: Tone }) {
    return (
        <Band id="problem" tone={tone} labelledBy="problem-title">
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
                <SectionHead
                    kicker="The problem"
                    id="problem-title"
                    title="Nepal types in three ways"
                    second="at once."
                    lead="Romanized Nepali, English, Devanagari - very often all in one line. Most models answer in Devanagari, switch to English, or miss the meaning."
                />
                <ul data-reveal="2" className="grid min-w-0 gap-4 rounded-[22px] bg-white p-5 ring-1 ring-boli-line sm:p-6">
                    {TYPED.map((t) => (
                        <li key={t.how} className="grid min-w-0 gap-1.5">
                            <span className={cn("justify-self-end text-xs", SKY_TEXT)}>{t.how}</span>
                            <ChatBubble from="me" className="font-mono text-[13px]">
                                {t.line}
                            </ChatBubble>
                        </li>
                    ))}
                </ul>
            </div>
        </Band>
    )
}

const PAIN_ICONS = [KeyRound, Cpu, Store, Banknote] as const

/** A clay picture for the pain points, unset until the file exists: /clay/about-pains.webp, 16:10. */
const PAINS_PICTURE: ClayPicture | undefined = undefined

/** Chapter two: the four reasons nobody could simply build on an open model in Nepal. */
export function PainsBand({ tone }: { tone: Tone }) {
    return (
        <Band id="pains" tone={tone} labelledBy="pains-title">
            <div className={cn("grid gap-10 lg:gap-14", PAINS_PICTURE && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center")}>
                <SectionHead
                    kicker="The pain points"
                    id="pains-title"
                    title="Why nobody could"
                    second="simply build on it."
                    lead="Four walls stood between a Nepali business and an open model. Each card says what stood there, and what is there now."
                />
                <ClaySlot picture={PAINS_PICTURE} />
            </div>
            <ol className="mt-12 grid gap-3 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
                {PAINS.map((pain, i) => {
                    const Icon = PAIN_ICONS[i] ?? KeyRound
                    return (
                        <li key={pain.title} data-reveal={revealStep(i)} className="flex min-w-0 flex-col gap-3 rounded-[22px] bg-boli-sand p-5 ring-1 ring-boli-ink/[0.05]">
                            <span className="flex items-center justify-between gap-3">
                                <span aria-hidden className="inline-flex size-10 items-center justify-center rounded-full bg-white text-boli-ink ring-1 ring-boli-line">
                                    <Icon className="size-4" strokeWidth={1.75} />
                                </span>
                                <span className="font-mono text-xs text-boli-muted">{String(i + 1).padStart(2, "0")}</span>
                            </span>
                            <h3 className="text-[15px] font-semibold text-boli-ink">{pain.title}</h3>
                            <p className="text-sm leading-6 text-boli-text">{pain.line}</p>
                            <p className="mt-auto rounded-2xl bg-white px-3 py-2 text-sm leading-6 text-boli-ink ring-1 ring-boli-line">{pain.answer}</p>
                        </li>
                    )
                })}
            </ol>
        </Band>
    )
}

/** Chapter three: the survey - nineteen platforms, fourteen checks, and where Boli stands on each. */
export function FoundBand({ tone }: { tone: Tone }) {
    return (
        <Band id="found" tone={tone} labelledBy="found-title">
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-14">
                <div className="min-w-0">
                    <SectionHead
                        kicker="What we found"
                        id="found-title"
                        title="The best platform we found"
                        second="scored 5 of 14."
                        lead="In November 2026 we checked every Nepal-based AI platform we could find - nineteen of them - against fourteen things a developer needs to start on their own. The next ones scored 2 or 2.5, each covering a different slice. None offered a self-serve key, free credits, public prices in rupees and docs together."
                    />
                    <p data-reveal="3" className="mt-4 max-w-2xl text-sm leading-6 text-boli-muted">
                        We read public pages only, with no sign-ups, so a few scores may be generous. We name no one: the point is the gap, not the companies.
                    </p>
                </div>
                <ArtFrame>
                    <PixelVignette id="aboutScorecard" className="block aspect-[96/60] h-auto w-full" />
                </ArtFrame>
            </div>
            <div data-reveal="2" className="mt-12 overflow-hidden rounded-[22px] bg-white ring-1 ring-boli-line sm:mt-14">
                <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-boli-line px-5 py-4">
                    <h3 className="text-[15px] font-semibold text-boli-ink">The fourteen checks</h3>
                    <p className="text-xs text-boli-muted">And where Boli stands on each today</p>
                </div>
                <ol className="grid gap-px bg-boli-line sm:grid-cols-2 [&>li]:bg-white">
                    {CHECKS.map((c, i) => (
                        <li key={c.name} className="flex min-w-0 items-center justify-between gap-3 px-5 py-3">
                            <span className="flex min-w-0 items-baseline gap-3">
                                <span className="font-mono text-xs text-boli-muted">{String(i + 1).padStart(2, "0")}</span>
                                <span className="min-w-0 text-sm text-boli-ink">{c.name}</span>
                            </span>
                            <MarkPill mark={c.boli} />
                        </li>
                    ))}
                </ol>
            </div>
        </Band>
    )
}

/** What an API call keeps (true: metadata only) and what it never keeps. */
const KEPT = ["Model", "Tokens", "Cost", "Time", "Status"] as const
const NOT_KEPT = ["Your prompt", "The answer"] as const

/** Chapter four: the five early decisions, each as a small drawing of the real thing. */
export function DecisionsBand({ tone }: { tone: Tone }) {
    const price = BOLI_CHAT.pricePerMillion
    return (
        <Band id="decided" tone={tone} labelledBy="decided-title">
            <SectionHead align="center" kicker="How we decided" id="decided-title" title="Five decisions," second="made early." />
            <div className="mt-12 grid gap-3 sm:mt-14 md:grid-cols-6">
                <BentoCard reveal={revealStep(0)} className="md:col-span-2" title={DECISIONS.open.title} line={DECISIONS.open.line}>
                    <div className="grid w-full max-w-[240px] gap-1.5 rounded-2xl bg-white p-4 ring-1 ring-boli-line">
                        <span className="flex items-center justify-between gap-2">
                            <span className="truncate font-mono text-sm text-boli-ink">{BOLI_CHAT.id}</span>
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-emerald-700">
                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                Open weights
                            </span>
                        </span>
                        <FactRow k="Base" v={BOLI_CHAT.label} />
                        <FactRow k="Licence" v={BOLI_CHAT.licence} />
                        <FactRow k="Context" v={`${BOLI_CHAT.contextTokens.toLocaleString("en-US")} tokens`} />
                    </div>
                </BentoCard>
                <BentoCard reveal={revealStep(1)} className="md:col-span-4" title={DECISIONS.tested.title} line={DECISIONS.tested.line}>
                    <div className="grid w-full max-w-md gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] sm:items-center">
                        <ArtFrame reveal={false}>
                            <PixelVignette id="aboutBench" className="block aspect-[96/60] h-auto w-full" />
                        </ArtFrame>
                        <span className="flex flex-wrap justify-center gap-2">
                            {BOLI_CHAT.languages.map((l) => (
                                <span key={l} className="rounded-full bg-white px-3 py-1 text-xs text-boli-text ring-1 ring-boli-line">
                                    {l}
                                </span>
                            ))}
                        </span>
                    </div>
                </BentoCard>
                <BentoCard reveal={revealStep(0)} className="md:col-span-2" title={DECISIONS.compatible.title} line={DECISIONS.compatible.line}>
                    <div className="w-full max-w-[260px] overflow-hidden rounded-2xl bg-neutral-900 p-4 font-mono text-[11px] leading-5 text-white/80">
                        <span className="block truncate">
                            <span className="text-white/45">from</span> openai <span className="text-white/45">import</span> OpenAI
                        </span>
                        <span className="block truncate">client = OpenAI(</span>
                        <span className="block truncate pl-4">
                            base_url=<span className="text-boli-sky-dark">&quot;.../v1&quot;</span>,
                        </span>
                        <span className="block truncate pl-4">
                            api_key=<span className="text-boli-sky-dark">&quot;{API_KEY_PREFIX}...&quot;</span>)
                        </span>
                    </div>
                </BentoCard>
                <BentoCard reveal={revealStep(1)} className="md:col-span-2" title={DECISIONS.rupees.title} line={DECISIONS.rupees.line}>
                    <div className="grid w-full max-w-[220px] gap-2 rounded-2xl bg-white p-4 ring-1 ring-boli-line">
                        <span className="text-xs text-boli-muted">{BOLI_CHAT.id} per 1M tokens</span>
                        <PriceRow k="Input" v={`Rs ${price.input}`} />
                        <PriceRow k="Output" v={`Rs ${price.output}`} />
                        <span className="mt-1 flex flex-wrap gap-1.5">
                            {["eSewa", "Khalti"].map((w) => (
                                <span key={w} className="rounded-full bg-boli-ground px-2.5 py-0.5 text-xs text-boli-text ring-1 ring-boli-line">
                                    {w}
                                </span>
                            ))}
                        </span>
                    </div>
                </BentoCard>
                <BentoCard reveal={revealStep(2)} className="md:col-span-2" title={DECISIONS.noPrompts.title} line={DECISIONS.noPrompts.line}>
                    <div className="grid w-full max-w-[240px] gap-1 rounded-2xl bg-white p-4 text-xs ring-1 ring-boli-line">
                        <span className="mb-1 text-boli-muted">One API call keeps</span>
                        {KEPT.map((k) => (
                            <span key={k} className="flex items-center gap-2 text-boli-ink">
                                <Check className="size-3.5 shrink-0 text-emerald-700" />
                                {k}
                            </span>
                        ))}
                        {NOT_KEPT.map((k) => (
                            <span key={k} className="flex items-center gap-2 text-boli-muted line-through">
                                <X className="size-3.5 shrink-0" />
                                {k}
                            </span>
                        ))}
                    </div>
                </BentoCard>
            </div>
        </Band>
    )
}

/** Chapter five: where Boli is today - Kura in its frame, the four facts, and the weak spots said plainly. */
export function TodayBand({ tone }: { tone: Tone }) {
    const p = BOLI_CHAT.pricePerMillion
    const facts: readonly (readonly [string, string])[] = [
        ["Model", `${BOLI_CHAT.id} - ${BOLI_CHAT.label}`],
        ["Price per 1M tokens", `Rs ${p.input} in, Rs ${p.output} out`],
        ["To start", `${WELCOME_CREDITS} free credits`],
        ["Rate limit", `${RATE_LIMIT_PER_MIN} requests a minute`],
    ]
    return (
        <Band id="today" tone={tone} labelledBy="today-title">
            <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)] lg:gap-14">
                <div className="min-w-0">
                    <SectionHead
                        kicker="Where we are today"
                        id="today-title"
                        title="One model, a chat"
                        second="and an API."
                        lead={`Boli is new. There is one model, ${KURA.name} for chatting with it, and an OpenAI-compatible API for building with it. We run the model, keep it up and price it in rupees.`}
                    />
                    <dl data-reveal="3" className="mt-8 grid max-w-xl gap-4 text-sm leading-6 text-boli-text">
                        <Note title="Next: Jawaf, in pilot">
                            With a small group of businesses: it answers their customers from their own website, files and facts, and takes a phone number when it does not
                            know. An account is now a workspace, so a team can share its credits and keys.
                        </Note>
                        <Note title="Said up front">
                            The model is small and makes mistakes: Hindi words slip in, grammar wobbles, and it can state things that are not true. We would rather say that
                            up front than make a big claim.
                        </Note>
                    </dl>
                </div>
                <div data-reveal="2" className="grid min-w-0 gap-3">
                    <AppFrame
                        path="/kura"
                        label={`${KURA.name} answering a request for a 30-minute meeting agenda, asked and answered in Romanized Nepali`}
                        bodyClassName="grid content-start gap-3"
                        sidebar={<FrameSidebar heading="Today" items={SAMPLE_KURA.history} active={SAMPLE_KURA.history[0]} />}
                    >
                        <ChatBubble from="me">{SAMPLE_KURA.ask}</ChatBubble>
                        <ChatBubble>
                            {SAMPLE_KURA.answer.map((l, i) => (
                                <span key={l} className={i === 0 ? "block" : "block pl-1"}>
                                    {l}
                                </span>
                            ))}
                        </ChatBubble>
                    </AppFrame>
                    <dl className={cn("grid grid-cols-2 gap-px overflow-hidden rounded-[22px]", WARM_SOFT_BG)}>
                        {facts.map(([k, v]) => (
                            <div key={k} className="min-w-0 px-4 py-3">
                                <dt className={cn("text-xs", SKY_TEXT)}>{k}</dt>
                                <dd className="mt-0.5 text-sm text-boli-ink">{v}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </div>
        </Band>
    )
}

/** The roadmap as a timeline (`#roadmap` is linked from /products - keep the id). */
export function RoadmapBand({ tone }: { tone: Tone }) {
    return (
        <Band id="roadmap" tone={tone} labelledBy="roadmap-title">
            <SectionHead kicker="Roadmap" id="roadmap-title" title="Chat first," second="then answers for businesses." />
            <ol className="mt-12 grid gap-0 sm:mt-14 lg:grid-cols-3 lg:gap-y-12">
                {ROADMAP.map((r, i) => (
                    <li
                        key={r.title}
                        data-reveal={revealStep(i)}
                        className="relative grid content-start gap-3 border-l border-boli-line pb-10 pl-6 lg:border-l-0 lg:border-t lg:pb-0 lg:pl-0 lg:pr-8 lg:pt-8"
                    >
                        <span
                            aria-hidden
                            className={cn(
                                "absolute -left-[5px] top-1 size-2.5 rounded-full ring-4 lg:-top-[5px] lg:left-0",
                                tone === "white" ? "ring-white" : "ring-boli-ground",
                                r.now ? "bg-boli-ink" : "border border-boli-line bg-white",
                            )}
                        />
                        <p className={cn("font-sans text-xs", r.now ? SKY_TEXT : "text-boli-muted")}>
                            {String(i + 1).padStart(2, "0")} - {r.stage}
                        </p>
                        <h3 className="text-2xl leading-tight text-boli-ink" style={DISPLAY.card}>
                            {r.title}
                        </h3>
                        <p className="max-w-xs font-sans text-sm leading-6 text-boli-text">{r.line}</p>
                    </li>
                ))}
            </ol>
        </Band>
    )
}

export function PrinciplesBand({ tone }: { tone: Tone }) {
    return (
        <Band id="principles" tone={tone} labelledBy="principles-title">
            <SectionHead kicker="Principles" id="principles-title" title="Four things" second="we will not trade." />
            <div className="mt-12 grid gap-3 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
                {PRINCIPLES.map((pr, i) => (
                    <article
                        key={pr.title}
                        data-reveal={revealStep(i)}
                        className={cn("flex min-w-0 flex-col gap-2 rounded-[22px] p-6 ring-1", tone === "white" ? "bg-boli-sand ring-boli-ink/[0.05]" : "bg-white ring-boli-line")}
                    >
                        <span className={cn("font-mono text-xs", SKY_TEXT)}>{String(i + 1).padStart(2, "0")}</span>
                        <h3 className="text-[22px] leading-tight text-boli-ink" style={DISPLAY.card}>
                            {pr.title}
                        </h3>
                        <p className="font-sans text-sm leading-6 text-boli-text">{pr.line}</p>
                    </article>
                ))}
            </div>
        </Band>
    )
}

/**
 * The team, with the same placeholder people and role lines as @repo/brand's TeamSection, re-laid with the two-line
 * section head (TeamSection draws its own one-line heading). Shown only while the page's SHOW_TEAM flag is on.
 */
const TEAM: readonly { id: TeamRole; role: string; line: string }[] = [
    { id: "founder", role: "Founder", line: "Sets the direction, writes the first draft of everything and answers the support email." },
    { id: "ml", role: "ML engineer", line: "Picks, quantizes and evaluates the open models, and keeps the GPUs busy." },
    { id: "designer", role: "Designer", line: "Draws the pixels, the pages and the thread." },
    { id: "community", role: "Community", line: "Runs the meetups, reads every message and brings back what people ask for." },
]

export function TeamBand({ tone }: { tone: Tone }) {
    return (
        <Band id="team" tone={tone} labelledBy="team-title">
            <SectionHead kicker="Team" id="team-title" title="The people" second="behind Boli." />
            <ArtRoot className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:mt-14 lg:grid-cols-4">
                {TEAM.map((r, i) => (
                    <article key={r.id} data-reveal={revealStep(i)} className="grid min-w-0 content-start gap-3">
                        <div className="overflow-hidden rounded-[22px] border border-boli-line bg-white">
                            <TeamPortrait role={r.id} className="block aspect-square w-full" />
                        </div>
                        <div className="min-w-0">
                            <h3 className="text-[19px] leading-tight text-boli-ink" style={DISPLAY.card}>
                                Your name here
                            </h3>
                            <p className={cn("mt-0.5 text-xs", SKY_TEXT)}>{r.role}</p>
                            <p className="mt-2 text-xs leading-5 text-boli-text">{r.line}</p>
                        </div>
                    </article>
                ))}
            </ArtRoot>
        </Band>
    )
}

function ArtFrame({ children, reveal = true }: { children: ReactNode; reveal?: boolean }) {
    return (
        <ArtRoot className="min-w-0 overflow-hidden rounded-[22px] border border-boli-line bg-white">
            <div data-reveal={reveal ? "1" : undefined}>{children}</div>
        </ArtRoot>
    )
}

function Note({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="min-w-0 border-l-2 border-boli-line pl-4">
            <dt className="font-[450] text-boli-ink">{title}</dt>
            <dd className="mt-1">{children}</dd>
        </div>
    )
}

function MarkPill({ mark }: { mark: Mark }) {
    return (
        <span
            className={cn(
                "inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs",
                mark === "today" && cn(SKY_SOFT_BG, SKY_TEXT),
                mark === "next" && "border border-boli-line bg-white text-boli-ink",
                mark === "later" && "bg-boli-sand text-boli-text",
                mark === "no" && "text-boli-muted",
            )}
        >
            {MARK_LABEL[mark]}
        </span>
    )
}

function PriceRow({ k, v }: { k: string; v: string }) {
    return (
        <span className="flex items-baseline justify-between gap-2">
            <span className="text-sm text-boli-text">{k}</span>
            <span className="font-serif text-2xl tabular-nums text-boli-ink">{v}</span>
        </span>
    )
}

function FactRow({ k, v }: { k: string; v: string }) {
    return (
        <span className="flex min-w-0 justify-between gap-3 text-xs">
            <span className="shrink-0 text-boli-muted">{k}</span>
            <span className="min-w-0 truncate text-boli-text">{v}</span>
        </span>
    )
}
