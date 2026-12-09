"use client"

import * as React from "react"
import { ArrowRight, Check, Copy, KeyRound, MessageSquare, Sparkles } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { BoliLogo } from "@repo/brand/boli-logo"
import { Segmented } from "@repo/brand/segmented"
import { BOLI_CHAT, CREDIT_PACKS, KURA, WELCOME_CREDITS } from "@repo/boli"

/*
 * The "Landing ideas" tab (owner, 2026-12-09): what Boli could borrow from hearagent.app's landing, drawn with Boli's
 * own type, colours and real numbers from @repo/boli. Mock-ups only (spans and divs; the two switches are the shared
 * Segmented). Each block says what it would replace on the live landing.
 *
 * Borrowed: a two-line headline with an italic second line; the PRODUCT shown inside a real frame instead of only a
 * drawing; features as a bento of small real-UI cards; a product tour with tabs; "how it works" steps that each show
 * the screen; one pricing card with a switch. Not borrowed: the black notch, uppercase eyebrows (Boli is sentence
 * case), the floating "watch with sound" video, and anything Apple-specific.
 */

const SERIF = "font-serif tracking-[-0.03em] text-boli-ink"

export function IdeasSection() {
    return (
        <div className="grid gap-20 font-sans">
            <header className="grid gap-4">
                <p className="text-xs text-boli-muted">Landing ideas from hearagent.app - 9 Dec 2026</p>
                <h2 className={cn(SERIF, "max-w-3xl text-[44px] leading-[1.04] sm:text-[56px]")}>
                    Show the product, <em className="font-[350] italic">not a drawing of it</em>
                </h2>
                <p className="max-w-2xl text-[15px] leading-7 text-boli-text">
                    What makes their page feel professional: every section shows a small, real piece of the product - a notification, a permission card, a
                    usage chart - inside soft cards, with a short line under it. Boli&apos;s second section draws pixel scenes instead (a bridge, a laptop, a
                    hut), which reads as decoration. Below, the same ideas in Boli&apos;s look. The pixel art stays where it is strong: the hero and the brand.
                </p>
                <ul className="grid max-w-3xl gap-1.5 text-sm text-boli-text">
                    {[
                        "1. Headline: a second line in italic carries the feeling",
                        "2. Hero: the product in a real frame over the pixel Himalaya",
                        "3. Why Boli: a bento of real-UI cards (replaces the four pixel panels)",
                        "4. Product tour: one big frame, tabs for Kura, API, Usage, Jawaf",
                        "5. How it works: three steps, each with its own small screen",
                        "6. Pricing: one card, a switch for the packs",
                    ].map((l) => <li key={l}>{l}</li>)}
                </ul>
            </header>

            <Block n="1 + 2" title="Hero: italic second line, the product in a frame" replaces="Replaces: the hero copy block (the pixel street stays below it)">
                <HeroIdea />
            </Block>
            <Block n="3" title="Why Boli as a bento of real pieces" replaces="Replaces: the four self-drawing pixel panels (The gap, Open models need running, Boli runs them, Anyone builds)">
                <BentoIdea />
            </Block>
            <Block n="4" title="A product tour with tabs" replaces="New: there is no single place on the landing that shows the app itself">
                <TourIdea />
            </Block>
            <Block n="5" title="How it works, each step with its screen" replaces="Replaces: the text-only how-it-works strip">
                <StepsIdea />
            </Block>
            <Block n="6" title="One pricing card with a switch" replaces="Replaces: the four pack cards in a row">
                <PricingIdea />
            </Block>
        </div>
    )
}

function Block({ n, title, replaces, children }: { n: string; title: string; replaces: string; children: React.ReactNode }) {
    return (
        <section className="grid gap-4">
            <div className="grid gap-1">
                <p className="font-mono text-xs text-boli-muted">{n}</p>
                <h3 className="text-base font-semibold text-boli-ink">{title}</h3>
                <p className="text-sm text-boli-text">{replaces}</p>
            </div>
            <div className="overflow-hidden rounded-[28px] border border-boli-line bg-boli-ground">{children}</div>
        </section>
    )
}

/** A heading the way their sections do it: a plain first line, the italic second line carries the feeling. */
function TwoLine({ first, second, className }: { first: string; second: string; className?: string }) {
    return (
        <p className={cn(SERIF, "text-center leading-[1.02]", className)}>
            {first}
            <br />
            <em className="font-[340] italic text-boli-ink/85">{second}</em>
        </p>
    )
}

function Kicker({ children }: { children: React.ReactNode }) {
    return <p className="text-center text-xs text-boli-sky-ink">{children}</p>
}

// ---- 1 + 2: hero ---------------------------------------------------------------------------------------------------

function HeroIdea() {
    return (
        <div className="relative isolate overflow-hidden bg-[linear-gradient(180deg,#bcd7f2_0%,#dcebf8_55%,var(--color-boli-ground)_100%)] px-4 pb-0 pt-14 sm:px-10">
            <div className="mx-auto grid max-w-3xl justify-items-center gap-5">
                <span className="inline-flex items-center gap-2 rounded-full bg-white/80 px-3 py-1 text-xs text-boli-text ring-1 ring-boli-ink/[0.06]">
                    <span className="size-1.5 rounded-full bg-emerald-500" /> {BOLI_CHAT.id} is live - {WELCOME_CREDITS} free credits
                </span>
                <TwoLine first="Open AI for Nepal," second="in the way you type." className="text-[44px] sm:text-[64px]" />
                <p className="max-w-xl text-center text-[15px] leading-7 text-boli-text">
                    English, Romanized Nepali or both in one line. An OpenAI-compatible API, priced in rupees.
                </p>
                <div className="flex flex-wrap justify-center gap-3">
                    <span className="inline-flex h-11 items-center gap-2 rounded-full bg-boli-ink px-5 text-sm font-medium text-white">Sign up free <ArrowRight className="size-4" /></span>
                    <span className="inline-flex h-11 items-center rounded-full bg-white px-5 text-sm font-medium text-boli-ink ring-1 ring-boli-line">Read the docs</span>
                </div>
            </div>
            {/* The product in a frame, sitting on the ground like their Mac window on the meadow. */}
            <div className="mx-auto mt-12 max-w-4xl translate-y-2 overflow-hidden rounded-t-[22px] border border-b-0 border-boli-ink/10 bg-white shadow-[0_30px_60px_-30px_rgba(20,40,70,0.45)]">
                <FrameBar url="app.bolihq.com/kura" />
                <div className="grid sm:grid-cols-[200px_minmax(0,1fr)]">
                    <div className="hidden border-r border-boli-line bg-boli-ground/60 p-3 sm:grid sm:content-start sm:gap-1">
                        <BoliLogo size={18} />
                        <span className="mt-3 text-xs text-boli-muted">Today</span>
                        {["Meeting agenda", "Dashain leave email", "SQL for sales"].map((t, i) => (
                            <span key={t} className={cn("truncate rounded-lg px-2 py-1.5 text-[13px]", i === 0 ? "bg-white text-boli-ink ring-1 ring-boli-line" : "text-boli-text")}>{t}</span>
                        ))}
                    </div>
                    <div className="grid gap-3 p-4 sm:p-6">
                        <Bubble me>malai bholi ko team meeting ko agenda chahiyo, 30 min ko</Bubble>
                        <Bubble>
                            Huncha! 30 minute ko agenda:
                            <br />1. Pichhillo hapta ko update (5 min)
                            <br />2. Yo hapta ko kaam baadfaad (15 min)
                            <br />3. Problem ra help chahine kura (10 min)
                        </Bubble>
                        <div className="mt-1 flex items-center justify-between rounded-2xl bg-boli-ground px-4 py-3 text-[13px] text-boli-muted ring-1 ring-boli-line">
                            Ask in English, Nepali or both
                            <span className="inline-flex size-7 items-center justify-center rounded-full bg-boli-ink text-white"><ArrowRight className="size-3.5" /></span>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    )
}

function FrameBar({ url }: { url: string }) {
    return (
        <div className="flex items-center gap-2 border-b border-boli-line px-4 py-2.5">
            <span className="size-2.5 rounded-full bg-[#ff5f57]" />
            <span className="size-2.5 rounded-full bg-[#febc2e]" />
            <span className="size-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-3 truncate rounded-full bg-boli-ground px-3 py-0.5 text-xs text-boli-muted">{url}</span>
        </div>
    )
}

function Bubble({ me, children }: { me?: boolean; children: React.ReactNode }) {
    return (
        <div className={cn("max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-6", me ? "justify-self-end bg-boli-ink text-white" : "justify-self-start bg-boli-ground text-boli-ink ring-1 ring-boli-line")}>
            {children}
        </div>
    )
}

// ---- 3: bento ------------------------------------------------------------------------------------------------------

function BentoIdea() {
    return (
        <div className="grid gap-8 px-4 py-14 sm:px-10">
            <div className="grid gap-3">
                <Kicker>Why Boli</Kicker>
                <TwoLine first="AI that speaks" second="the way Nepal types." className="text-[36px] sm:text-[48px]" />
            </div>
            <div className="grid gap-3 md:grid-cols-6">
                <Card className="md:col-span-4" title="It reads how you actually type" line="Romanized Nepali, Devanagari, English, or all three in one line. No switching modes.">
                    <div className="grid w-full max-w-md gap-2">
                        <Bubble me>yo invoice ko total kati ho? VAT include cha?</Bubble>
                        <Bubble>Total Rs 11,300 ho - VAT 13% (Rs 1,300) include cha.</Bubble>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-center gap-2">
                        {BOLI_CHAT.languages.map((l, i) => (
                            <span key={l} className={cn("rounded-full px-3 py-1 text-xs", i === 1 ? "bg-white text-boli-ink ring-2 ring-boli-ink" : "bg-white text-boli-text ring-1 ring-boli-line")}>{l}</span>
                        ))}
                    </div>
                </Card>
                <Card className="md:col-span-2" title="Priced in rupees" line={`Pay with eSewa or Khalti. ${WELCOME_CREDITS} credits free to start.`}>
                    <div className="grid w-full max-w-[220px] gap-2 rounded-2xl bg-white p-4 ring-1 ring-boli-line">
                        <span className="text-xs text-boli-muted">{BOLI_CHAT.id} per 1M tokens</span>
                        <span className="flex items-baseline justify-between"><span className="text-sm text-boli-text">Input</span><span className="font-serif text-2xl text-boli-ink">Rs {BOLI_CHAT.pricePerMillion.input}</span></span>
                        <span className="flex items-baseline justify-between"><span className="text-sm text-boli-text">Output</span><span className="font-serif text-2xl text-boli-ink">Rs {BOLI_CHAT.pricePerMillion.output}</span></span>
                    </div>
                </Card>
                <Card className="md:col-span-2" title="Drop-in OpenAI API" line="Change the base URL and the key. Your SDK, your code, unchanged.">
                    <div className="w-full max-w-[260px] rounded-2xl bg-[#16181b] p-4 font-mono text-[11px] leading-5 text-white/80">
                        <span className="text-white/45">from</span> openai <span className="text-white/45">import</span> OpenAI
                        <br />client = OpenAI(
                        <br />&nbsp;&nbsp;base_url=<span className="text-[#9fd3ff]">&quot;…/v1&quot;</span>,
                        <br />&nbsp;&nbsp;api_key=<span className="text-[#9fd3ff]">&quot;boli_sk_…&quot;</span>)
                    </div>
                </Card>
                <Card className="md:col-span-2" title="Open weights, named" line="You always know which model answered - and you could run it yourself.">
                    <div className="grid w-full max-w-[240px] gap-1.5 rounded-2xl bg-white p-4 ring-1 ring-boli-line">
                        <span className="flex items-center justify-between"><span className="font-mono text-sm text-boli-ink">{BOLI_CHAT.id}</span><span className="inline-flex items-center gap-1 text-xs text-emerald-700"><span className="size-1.5 rounded-full bg-emerald-500" />Live</span></span>
                        <Row k="Base" v={BOLI_CHAT.label} />
                        <Row k="Licence" v={BOLI_CHAT.licence} />
                        <Row k="Context" v={`${BOLI_CHAT.contextTokens.toLocaleString("en-US")} tokens`} />
                    </div>
                </Card>
                <Card className="md:col-span-2" dark title="Your month in pixels" line="Tokens and credits day by day - the pixel look, used for data.">
                    <PixelMonth />
                </Card>
                <Card className="md:col-span-3" title="Jawaf answers on your website" line="Paste your link, Boli reads the site, a chat bubble answers your customers.">
                    <div className="relative h-[150px] w-full max-w-sm rounded-2xl bg-white ring-1 ring-boli-line">
                        <div className="absolute right-3 bottom-14 w-56 rounded-2xl bg-white p-3 text-[13px] shadow-[0_12px_30px_-12px_rgba(20,20,20,0.35)] ring-1 ring-boli-line">
                            <span className="block text-xs text-boli-muted">Gurukul HQ</span>
                            <span className="mt-1 block text-boli-ink">Admission khulla cha? Fee kati ho?</span>
                        </div>
                        <span className="absolute right-3 bottom-3 inline-flex size-10 items-center justify-center rounded-full bg-boli-ink text-white"><MessageSquare className="size-4" /></span>
                    </div>
                </Card>
                <Card className="md:col-span-3" title="Every answer from your own words" line="Visitors get answers from your pages and facts - and you see what they asked.">
                    <div className="grid w-full max-w-sm gap-2">
                        {[["Do you deliver outside Kathmandu?", "Answered"], ["Esko price kati ho?", "Answered"], ["Saturday khulcha?", "Add an answer"]].map(([q, s]) => (
                            <span key={q} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-[13px] ring-1 ring-boli-line">
                                <span className="truncate text-boli-ink">{q}</span>
                                <span className={cn("shrink-0 text-xs", s === "Answered" ? "text-emerald-700" : "text-boli-sky-ink")}>{s}</span>
                            </span>
                        ))}
                    </div>
                </Card>
            </div>
        </div>
    )
}

function Row({ k, v }: { k: string; v: string }) {
    return <span className="flex justify-between gap-3 text-xs"><span className="text-boli-muted">{k}</span><span className="truncate text-boli-text">{v}</span></span>
}

function Card({ title, line, className, dark, children }: { title: string; line: string; className?: string; dark?: boolean; children: React.ReactNode }) {
    return (
        <div className={cn("flex min-w-0 flex-col rounded-[22px] p-5 ring-1", dark ? "bg-[#2a2c2f] ring-black/10" : "bg-[#efede7] ring-boli-ink/[0.05]", className)}>
            <div className="flex min-h-[170px] flex-1 flex-col items-center justify-center py-3">{children}</div>
            <p className={cn("mt-4 text-[15px] font-semibold", dark ? "text-white" : "text-boli-ink")}>{title}</p>
            <p className={cn("mt-1 text-sm leading-6", dark ? "text-white/65" : "text-boli-text")}>{line}</p>
        </div>
    )
}

/** Thirty days as columns of lit pixels - deterministic, no Math.random (server and browser must agree). */
function PixelMonth() {
    const days = Array.from({ length: 30 }, (_, i) => (i > 21 ? 0 : 1 + ((i * 7 + 3) % 5)))
    return (
        <div className="w-full max-w-[260px] rounded-2xl bg-black/30 p-3">
            <div className="mb-2 flex justify-between text-white">
                <span><span className="block text-sm font-semibold">1.2M</span><span className="text-[10px] text-white/55">Tokens</span></span>
                <span><span className="block text-sm font-semibold">Rs 4.10</span><span className="text-[10px] text-white/55">Spent</span></span>
                <span><span className="block text-sm font-semibold">22/30</span><span className="text-[10px] text-white/55">Days</span></span>
            </div>
            <div className="flex items-end gap-[2px]">
                {days.map((h, i) => (
                    <span key={i} className="grid gap-[2px]">
                        {Array.from({ length: 6 }, (_, r) => (
                            <span key={r} className={cn("size-[5px] rounded-[1px]", 5 - r < h ? "bg-[#7cc4ff]" : "bg-white/10")} />
                        ))}
                    </span>
                ))}
            </div>
        </div>
    )
}

// ---- 4: tour -------------------------------------------------------------------------------------------------------

type TourTab = "kura" | "api" | "usage" | "jawaf"

function TourIdea() {
    const [tab, setTab] = React.useState<TourTab>("kura")
    const captions: Record<TourTab, string> = {
        kura: `${KURA.name} - ${KURA.subtitle.toLowerCase()}.`,
        api: "Keys you can name, limit and revoke. The secret shows once.",
        usage: "Every call with its tokens and its cost in rupees.",
        jawaf: "Questions your visitors asked, and the ones still waiting for an answer.",
    }
    return (
        <div className="grid justify-items-center gap-6 px-4 py-14 sm:px-10">
            <Kicker>The app</Kicker>
            <TwoLine first="Everything in one place," second="nothing you have to set up." className="text-[36px] sm:text-[48px]" />
            <Segmented
                label="Product tour"
                value={tab}
                onValueChange={setTab}
                options={[{ value: "kura", label: "Kura" }, { value: "api", label: "API keys" }, { value: "usage", label: "Usage" }, { value: "jawaf", label: "Jawaf" }]}
            />
            <div className="w-full max-w-4xl overflow-hidden rounded-[22px] border border-boli-ink/10 bg-white shadow-[0_24px_50px_-30px_rgba(20,20,20,0.4)]">
                <FrameBar url={`app.bolihq.com/${tab === "api" ? "keys" : tab}`} />
                <div className="grid min-h-[300px] sm:grid-cols-[180px_minmax(0,1fr)]">
                    <div className="hidden border-r border-boli-line bg-boli-ground/60 p-3 sm:grid sm:content-start sm:gap-1">
                        <BoliLogo size={18} />
                        <span className="mt-3" />
                        {([["kura", "Kura"], ["api", "API keys"], ["usage", "Usage"], ["jawaf", "Jawaf"]] as const).map(([v, l]) => (
                            <span key={v} className={cn("rounded-lg px-2 py-1.5 text-[13px]", v === tab ? "bg-white text-boli-ink ring-1 ring-boli-line" : "text-boli-text")}>{l}</span>
                        ))}
                    </div>
                    <div className="min-w-0 p-5 sm:p-6">{tab === "kura" ? <TourKura /> : tab === "api" ? <TourKeys /> : tab === "usage" ? <TourUsage /> : <TourJawaf />}</div>
                </div>
            </div>
            <p className="text-sm text-boli-text">{captions[tab]}</p>
        </div>
    )
}

function ScreenTitle({ title, line }: { title: string; line: string }) {
    return (
        <div className="mb-4">
            <p className="text-xl font-semibold text-boli-ink">{title}</p>
            <p className="text-xs text-boli-muted">{line}</p>
        </div>
    )
}

function TourKura() {
    return (
        <div className="grid gap-3">
            <Bubble me>Dashain bida ko lagi manager lai email lekhdinu, formal English ma</Bubble>
            <Bubble>Subject: Leave request for Dashain - I would like to request leave from Ashwin 25 to Kartik 2 ...</Bubble>
        </div>
    )
}

function TourKeys() {
    return (
        <div>
            <ScreenTitle title="API keys" line="Use them with any OpenAI SDK." />
            <div className="divide-y divide-boli-line rounded-xl ring-1 ring-boli-line">
                {[["Production", "boli_sk_…a91f", "Used 2 min ago"], ["Staging", "boli_sk_…07cd", "Used yesterday"], ["Laptop", "boli_sk_…5be2", "Never used"]].map(([n, k, u]) => (
                    <div key={n} className="flex items-center gap-3 px-3 py-2.5 text-[13px]">
                        <KeyRound className="size-4 text-boli-muted" />
                        <span className="w-24 truncate text-boli-ink">{n}</span>
                        <span className="flex-1 truncate font-mono text-xs text-boli-text">{k}</span>
                        <span className="hidden text-xs text-boli-muted sm:block">{u}</span>
                        <Copy className="size-3.5 text-boli-muted" />
                    </div>
                ))}
            </div>
        </div>
    )
}

function TourUsage() {
    return (
        <div>
            <ScreenTitle title="Usage" line="Last 30 days, in credits (1 credit = Rs 1)." />
            <div className="mb-4 grid grid-cols-3 divide-x divide-boli-line rounded-xl ring-1 ring-boli-line">
                {[["Requests", "1,284"], ["Tokens", "1.2M"], ["Spent", "4.10"]].map(([k, v]) => (
                    <div key={k} className="px-3 py-2.5"><span className="block text-xs text-boli-muted">{k}</span><span className="text-lg font-semibold text-boli-ink">{v}</span></div>
                ))}
            </div>
            <div className="flex h-24 items-end gap-1">
                {Array.from({ length: 30 }, (_, i) => (
                    <span key={i} className={cn("flex-1 rounded-t-sm", i === 21 ? "bg-boli-sky-ink" : "bg-boli-ink/15")} style={{ height: `${i > 21 ? 4 : 18 + ((i * 13) % 70)}%` }} />
                ))}
            </div>
        </div>
    )
}

function TourJawaf() {
    return (
        <div>
            <ScreenTitle title="Insights" line="Gurukul HQ - last 30 days." />
            <div className="grid gap-2">
                {[["Admission kahile khulcha?", "12", "Answered"], ["Fee structure kati ho?", "9", "Answered"], ["Hostel facility cha?", "4", "Add an answer"]].map(([q, n, s]) => (
                    <div key={q} className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-[13px] ring-1 ring-boli-line">
                        <span className="flex-1 truncate text-boli-ink">{q}</span>
                        <span className="text-xs text-boli-muted">{n} asked</span>
                        <span className={cn("w-24 text-right text-xs", s === "Answered" ? "text-emerald-700" : "text-boli-sky-ink")}>{s}</span>
                    </div>
                ))}
            </div>
        </div>
    )
}

// ---- 5: steps ------------------------------------------------------------------------------------------------------

function StepsIdea() {
    return (
        <div className="grid gap-8 px-4 py-14 sm:px-10">
            <div className="grid gap-3">
                <Kicker>How it works</Kicker>
                <TwoLine first="A key in a minute." second="Then it just answers." className="text-[36px] sm:text-[48px]" />
            </div>
            <div className="grid gap-3 md:grid-cols-3">
                <Step n={1} title="Sign up" line={`Email or Google. ${WELCOME_CREDITS} credits land in your account.`}>
                    <span className="inline-flex items-center gap-2 rounded-2xl bg-white px-4 py-3 text-sm text-boli-ink ring-1 ring-boli-line">
                        <Sparkles className="size-4 text-boli-sky-ink" /> {WELCOME_CREDITS} free credits added
                    </span>
                </Step>
                <Step n={2} title="Create a key" line="Name it, copy it once, keep it on your server.">
                    <span className="flex w-full max-w-[240px] items-center justify-between gap-2 rounded-2xl bg-white px-4 py-3 ring-1 ring-boli-line">
                        <span className="font-mono text-xs text-boli-ink">boli_sk_9f2c…</span>
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-700"><Check className="size-3.5" /> Copied</span>
                    </span>
                </Step>
                <Step n={3} title="Call /v1" line="Any OpenAI SDK. Nepali in, Nepali out.">
                    <span className="grid w-full max-w-[240px] gap-1 rounded-2xl bg-white px-4 py-3 text-[13px] ring-1 ring-boli-line">
                        <span className="font-mono text-xs text-boli-muted">POST /v1/chat/completions</span>
                        <span className="text-boli-ink">&quot;Namaste! K maddat garna sakchhu?&quot;</span>
                    </span>
                </Step>
            </div>
        </div>
    )
}

function Step({ n, title, line, children }: { n: number; title: string; line: string; children: React.ReactNode }) {
    return (
        <div className="flex flex-col rounded-[22px] bg-[#efede7] p-3 ring-1 ring-boli-ink/[0.05]">
            <div className="flex h-[150px] items-center justify-center rounded-[16px] bg-boli-ground/70 ring-1 ring-boli-line">{children}</div>
            <div className="px-2 pb-2 pt-4">
                <span className="inline-flex size-6 items-center justify-center rounded-full bg-boli-ink text-xs text-white">{n}</span>
                <p className="mt-2 text-[15px] font-semibold text-boli-ink">{title}</p>
                <p className="mt-1 text-sm text-boli-text">{line}</p>
            </div>
        </div>
    )
}

// ---- 6: pricing ----------------------------------------------------------------------------------------------------

function PricingIdea() {
    const [id, setId] = React.useState<string>(CREDIT_PACKS[1].id)
    const pack = CREDIT_PACKS.find((p) => p.id === id) ?? CREDIT_PACKS[1]
    const bonus = pack.credits - pack.rupees
    // Credits per 1M output tokens is the output price; a rough "how far does it go" line from real prices.
    const outputMillions = Math.floor(pack.credits / BOLI_CHAT.pricePerMillion.output)
    return (
        <div className="grid justify-items-center gap-6 px-4 py-14 sm:px-10">
            <Kicker>Pricing</Kicker>
            <TwoLine first="Pay in rupees." second="Only for what you use." className="text-[36px] sm:text-[48px]" />
            <div className="w-full max-w-sm overflow-hidden rounded-[24px] bg-white ring-1 ring-boli-line">
                <div className="grid gap-4 bg-[linear-gradient(180deg,#dcebf8,#ffffff)] p-6">
                    <div className="flex items-baseline justify-between">
                        <span><span className="font-serif text-4xl italic text-boli-ink">{pack.credits.toLocaleString("en-US")}</span><span className="ml-2 text-sm text-boli-text">credits</span></span>
                        {bonus > 0 ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700 ring-1 ring-emerald-200">+{bonus} bonus</span> : null}
                    </div>
                    <p className="text-sm text-boli-text"><span className="text-2xl font-semibold text-boli-ink">Rs {pack.rupees.toLocaleString("en-US")}</span> once - {pack.name}</p>
                    <Segmented label="Credit pack" size="sm" value={pack.id} onValueChange={setId} options={CREDIT_PACKS.map((p) => ({ value: p.id, label: `Rs ${p.rupees.toLocaleString("en-US")}` }))} />
                </div>
                <ul className="grid gap-2.5 p-6 text-sm text-boli-text">
                    <li className="flex gap-2"><Check className="mt-0.5 size-4 text-boli-sky-ink" />About {outputMillions.toLocaleString("en-US")}M tokens of answers on {BOLI_CHAT.id}</li>
                    <li className="flex gap-2"><Check className="mt-0.5 size-4 text-boli-sky-ink" />Kura chat and the API from one balance</li>
                    <li className="flex gap-2"><Check className="mt-0.5 size-4 text-boli-sky-ink" />eSewa or Khalti, no card needed</li>
                    <li className="flex gap-2"><Check className="mt-0.5 size-4 text-boli-sky-ink" />Credits never expire</li>
                </ul>
                <div className="px-6 pb-6">
                    <span className="flex h-11 items-center justify-center gap-2 rounded-full bg-boli-ink text-sm font-medium text-white">Start with {WELCOME_CREDITS} free credits <ArrowRight className="size-4" /></span>
                </div>
            </div>
        </div>
    )
}
