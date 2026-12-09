import type { Metadata } from "next"
import { ArrowRight, Check, X } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { cn } from "@repo/ui/lib/utils"
import { HighlightedCodeTabs } from "@repo/brand/code-tabs-server"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { API_PATHS, BOLI_CHAT, costMicro, DEFAULT_SYSTEM_PROMPT, KURA, KURA_DEFAULTS, MICRO_PER_CREDIT, RATE_LIMIT_PER_MIN, WELCOME_CREDITS } from "@repo/boli"
import { buildSamples } from "@repo/boli/code-samples"
import { CtaBand } from "@/app/_landing/cta-band"
import { CodeBlock } from "@/app/(public)/docs/_components/prose"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { Band, revealStep, SectionHead } from "@/components/public/section"
import { JsonLd } from "@/components/json-ld"
import { API_ORIGIN, KEYS_URL, KURA_URL } from "@/lib/app-links"
import { ROUTES } from "@/lib/routes"
import { apiServiceSchema, breadcrumbSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { ApiFrame } from "../_components/api-frame"
import { ModelCard } from "../_components/model-card"
import { ModelHero } from "../_components/model-hero"

const M = BOLI_CHAT

export const metadata: Metadata = pageMeta({
    title: `${M.id} - ${M.label}`,
    description: `${M.id} is ${M.label}, an open model (${M.licence}) that reads English, Romanized Nepali, Devanagari and the mix. Rs ${M.pricePerMillion.input} in, Rs ${M.pricePerMillion.output} out per 1M tokens.`,
    path: ROUTES.model(M.id),
})

/** Credits as a plain number with up to 4 decimals (a call costs fractions of a rupee). */
function credits(micro: number): string {
    return (micro / MICRO_PER_CREDIT).toLocaleString("en-US", { maximumFractionDigits: 4 })
}

/** The same request in three scripts, each answered in its own (illustrative; the Devanagari pair is /kura's). */
const SCRIPTS: readonly { label: string; q: string; a: string }[] = [
    { label: "English", q: "Explain what an API key is in two sentences.", a: "An API key is a secret string that tells a service who is calling it. You send it with each request." },
    { label: "Romanized Nepali", q: "mero exam sakiyo, aba k garne?", a: "Badhai cha! Aaja ek din aaram gara. Result aauna aghi naya kura sikna suru garna sakchau." },
    { label: "Nepali (Devanagari)", q: "नेपालको सबैभन्दा लामो नदी कुन हो?", a: "कर्णाली नदी नेपालको सबैभन्दा लामो नदी हो।" },
]

const GOOD_FITS = [
    "Short replies to customers who write Romanized Nepali, English or both.",
    "One-line summaries and drafting a message in the user's own mix.",
    "Labelling: sorting a message into one of a few categories.",
    "Explaining a term or a step in plain words.",
] as const

/*
 * Owner review 2026-12-10: this page is the MODEL's (what it is, how it answers, what it costs, how to call it); /kura
 * is the chat app. So the hero shows an API call and its response (ApiFrame), not a Kura chat, and the API leads the
 * actions; Kura is one line in the note and the closing band's second button.
 *
 * The boli-chat model page (plan/web/site/site-redesign-hearagent.md task 6, owner 2026-12-10: the landing's patterns,
 * "show the product"). Hero with boli-chat answering in Kura -> at a glance (the model card + the API facts) ->
 * languages (the same request in three scripts + the system prompt that keeps the script) -> prices (two numbers and a
 * worked example) -> example requests (code tabs) -> thinking (the request body) -> good and poor fits -> limits and
 * what is next -> the ask. Section ids are the old contents ids, so deep links still land. Every number is read from
 * @repo/boli. Bands: ground (hero), white, ground, white, ground, white, ground, white, ground (CTA).
 */
export default function BoliChatPage() {
    const p = M.pricePerMillion
    const example = { input: 1000, output: 500 }
    const exampleMicro = costMicro(M, example.input, example.output)
    const perRupee = Math.floor(MICRO_PER_CREDIT / exampleMicro)
    const samples = buildSamples({ baseUrl: API_ORIGIN })
    const thinkSample = JSON.stringify(
        { model: M.id, messages: [{ role: "user", content: "2 kg chamal ko Rs 180, 5 kg ko kati?" }], think: true, max_tokens: KURA_DEFAULTS.maxTokens },
        null,
        2,
    )
    const poorFits = [
        "Facts that must be right without checking - it can invent names and details.",
        `Long documents: the whole conversation must fit in ${M.contextTokens.toLocaleString("en-US")} tokens.`,
        "Reading images or scanned pages - document reading is next on the roadmap.",
        "Polished formal Nepali: it still slips on grammar and sometimes uses Hindi words.",
    ]
    const api: readonly [string, string][] = [
        ["Weights", M.base],
        ["Rate limit", `${RATE_LIMIT_PER_MIN} requests a minute per account, shared by every key and ${KURA.name}`],
        ["Endpoint", `POST ${API_PATHS.chatCompletions}`],
        ["Thinking", "Off by default; turn it on per request"],
    ]
    return (
        <>
            <JsonLd
                data={[
                    apiServiceSchema(),
                    breadcrumbSchema([
                        { name: "Models", path: ROUTES.models },
                        { name: M.id, path: ROUTES.model(M.id) },
                    ]),
                ]}
            />

            <ModelHero
                kicker="Models - Live"
                title={M.id}
                second="the model behind every Boli answer."
                line={`${M.label}, open weights under ${M.licence}, served from our own servers. Call it from your code with any OpenAI SDK, priced per token in rupees.`}
                actions={
                    <>
                        <PillButton asChild size="lg">
                            <a href={KEYS_URL}>
                                Get API key <ArrowRight aria-hidden />
                            </a>
                        </PillButton>
                        <PillButton asChild size="lg" variant="secondary">
                            <AppLink href={ROUTES.doc("quickstart")}>Quickstart</AppLink>
                        </PillButton>
                    </>
                }
                note={`${WELCOME_CREDITS} free credits when you verify your email. Want to chat instead? ${KURA.name} runs on this model.`}
                aside={<ApiFrame />}
            />

            <Band id="at-a-glance" tone="white" labelledBy="at-a-glance-title" innerClassName="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
                <div className="min-w-0">
                    <SectionHead
                        kicker="At a glance"
                        id="at-a-glance-title"
                        title="A small open model,"
                        second="named and priced in rupees."
                        lead="You always know which model answered, what it runs on, and what a call costs."
                    />
                    <dl data-reveal="3" className="mt-8 grid gap-0 divide-y divide-boli-line rounded-2xl bg-boli-ground/60 px-4 text-sm ring-1 ring-boli-line">
                        {api.map(([k, v]) => (
                            <div key={k} className="grid min-w-0 gap-1 py-3 sm:grid-cols-[7rem_minmax(0,1fr)] sm:gap-4">
                                <dt className="text-boli-muted">{k}</dt>
                                <dd className={cn("min-w-0 break-words text-boli-ink", k === "Endpoint" && "font-mono text-xs leading-5")}>{v}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
                <div data-reveal="2" className="min-w-0">
                    <ModelCard className="mx-auto max-w-lg" />
                </div>
            </Band>

            <Band id="languages" labelledBy="languages-title">
                <SectionHead
                    kicker="Languages and how it answers"
                    id="languages-title"
                    title="Answers in your script,"
                    second="not the one it prefers."
                    lead={`People in Nepal write English, Devanagari, Romanized Nepali and most often the mix. ${M.id} reads all of them and answers in the script you wrote in.`}
                />
                <ul className="mt-12 grid gap-3 sm:mt-14 md:grid-cols-3">
                    {SCRIPTS.map((s, i) => (
                        <li key={s.label} data-reveal={revealStep(i)} className="flex min-w-0 flex-col rounded-[22px] bg-boli-sand p-3 ring-1 ring-boli-ink/[0.05]">
                            <div aria-hidden className="grid min-h-[170px] min-w-0 content-center gap-2 rounded-[16px] bg-white/70 p-3 ring-1 ring-boli-line">
                                <ChatBubble from="me" className="text-[13px]">
                                    {s.q}
                                </ChatBubble>
                                <ChatBubble className="text-[13px]">{s.a}</ChatBubble>
                            </div>
                            <h3 className="px-2 pb-1 pt-4 text-[15px] font-semibold text-boli-ink">Ask in {s.label}</h3>
                            <p className="px-2 pb-2 text-sm leading-6 text-boli-text">The answer comes back in {s.label}.</p>
                        </li>
                    ))}
                </ul>
                <div className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:items-center lg:gap-12">
                    <div className="min-w-0">
                        <h3 className="text-2xl leading-tight text-boli-ink" style={DISPLAY.card}>
                            One line keeps the script
                        </h3>
                        <p className="mt-3 max-w-md text-[15px] leading-7 text-boli-text">
                            Small models tend to switch to Devanagari when they see Nepali. In our tests an explicit mapping in the system prompt fixes it.{" "}
                            {KURA.name} uses this prompt by default, and you can send it with your own API calls.
                        </p>
                    </div>
                    <CodeBlock label="System prompt" code={DEFAULT_SYSTEM_PROMPT} wrap className="mt-0" />
                </div>
            </Band>

            <Band id="prices" tone="white" labelledBy="prices-title" innerClassName="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
                <div className="min-w-0">
                    <SectionHead
                        kicker="Prices"
                        id="prices-title"
                        title={`Rs ${p.input} in, Rs ${p.output} out,`}
                        second="per million tokens."
                        lead="1 credit = Rs 1, and each call is charged to a millionth of a credit, so small calls cost what they use."
                    />
                    <AppLink
                        href={ROUTES.doc("models")}
                        className="mt-6 inline-flex cursor-pointer items-center gap-1 text-sm font-[450] text-boli-sky-ink underline-offset-4 hover:underline"
                    >
                        Credits, packs and what happens at zero <ArrowRight aria-hidden className="size-3.5" />
                    </AppLink>
                </div>
                <div data-reveal="2" className="grid min-w-0 gap-3 sm:grid-cols-2">
                    <PriceTile label="Input tokens" value={`Rs ${p.input}`} hint="per 1M" />
                    <PriceTile label="Output tokens" value={`Rs ${p.output}`} hint="per 1M, thinking included" />
                    <div className="rounded-[22px] bg-boli-sky-wash p-5 ring-1 ring-boli-line sm:col-span-2">
                        <p className="text-xs text-boli-muted">A worked example</p>
                        <p className="mt-2 text-sm leading-6 text-boli-ink">
                            {example.input.toLocaleString("en-US")} input + {example.output.toLocaleString("en-US")} output tokens ={" "}
                            <span className="font-semibold tabular-nums">{credits(exampleMicro)} credits</span>.
                        </p>
                        <p className="mt-1 text-sm leading-6 text-boli-text">Rs 1 pays for about {perRupee.toLocaleString("en-US")} calls like it.</p>
                    </div>
                </div>
            </Band>

            <Band id="examples" labelledBy="examples-title" innerClassName="grid items-center gap-10 lg:grid-cols-[1fr_1.35fr] lg:gap-14">
                <div className="min-w-0">
                    <SectionHead
                        kicker="Example requests"
                        id="examples-title"
                        title="Your OpenAI SDK,"
                        second={`pointed at ${M.id}.`}
                        lead="The API speaks the OpenAI format: the official SDKs work with Boli's base URL and your Boli key. The same first call in five languages."
                    />
                    <AppLink
                        href={ROUTES.doc("quickstart")}
                        className="mt-6 inline-flex cursor-pointer items-center gap-1 text-sm font-[450] text-boli-sky-ink underline-offset-4 hover:underline"
                    >
                        Read the quickstart <ArrowRight aria-hidden className="size-3.5" />
                    </AppLink>
                </div>
                <div data-reveal="2" className="min-w-0">
                    <HighlightedCodeTabs samples={samples} defaultLanguage="python" className="min-w-0" bodyViewportClassName="h-[19rem] sm:h-[24rem]" />
                </div>
            </Band>

            <Band id="thinking" tone="white" labelledBy="thinking-title" innerClassName="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
                <div className="min-w-0">
                    <SectionHead
                        kicker="Thinking"
                        id="thinking-title"
                        title="Thinks first"
                        second="when you ask it to."
                        lead="Send think: true and the model reasons before it answers. It helps with multi-step questions and costs more: thinking tokens count as output. Off unless you ask."
                    />
                </div>
                <div data-reveal="2" className="min-w-0">
                    <CodeBlock label="Request body" code={thinkSample} lang="json" className="mt-0" />
                </div>
            </Band>

            <Band id="fits" labelledBy="fits-title">
                <SectionHead align="center" kicker="Good fits and poor fits" id="fits-title" title="What it does well," second="and where to wait." />
                <div className="mt-12 grid gap-3 sm:mt-14 md:grid-cols-2">
                    <FitCard title="Good fits today" items={GOOD_FITS} good reveal={revealStep(0)} />
                    <FitCard title="Poor fits today" items={poorFits} reveal={revealStep(1)} />
                </div>
            </Band>

            <Band id="limits" tone="white" labelledBy="limits-title" innerClassName="grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)] lg:gap-14">
                <SectionHead
                    kicker="Limits"
                    id="limits-title"
                    title="Not a frontier model,"
                    second="and honest about it."
                    lead={`${M.id} is a small model (${M.label}) chosen because it understands Romanized Nepali and runs at a price that makes sense in rupees. Check anything important, keep prompts short, and tell it to say when it is not sure.`}
                />
                <AppLink
                    href={ROUTES.modelsRoadmap}
                    data-reveal="2"
                    className="flex min-w-0 cursor-pointer flex-col rounded-[22px] bg-boli-sand p-5 ring-1 ring-boli-ink/[0.05] transition-shadow hover:ring-boli-ink/20"
                >
                    <span className="text-xs text-boli-muted">What is next</span>
                    <span className="mt-2 text-[15px] font-semibold text-boli-ink">Document reading and speech</span>
                    <span className="mt-1 text-sm leading-6 text-boli-text">On the roadmap. Fine-tuning on Nepali input is how the gaps above get closed.</span>
                    <span className="mt-4 inline-flex items-center gap-1 text-sm font-[450] text-boli-sky-ink">
                        See the roadmap <ArrowRight aria-hidden className="size-3.5" />
                    </span>
                </AppLink>
            </Band>

            <CtaBand
                title={`Build with ${M.id}`}
                second="your first call in five minutes."
                line={`${WELCOME_CREDITS} free credits when you verify your email. No card.`}
                primary={{ label: "Get API key", href: KEYS_URL }}
                secondary={{ label: `Try it in ${KURA.name}`, href: KURA_URL }}
            />
        </>
    )
}

function PriceTile({ label, value, hint }: { label: string; value: string; hint: string }) {
    return (
        <div className="min-w-0 rounded-[22px] bg-boli-sand p-5 ring-1 ring-boli-ink/[0.05]">
            <p className="text-xs text-boli-muted">{label}</p>
            <p className="mt-2 text-5xl tabular-nums text-boli-ink" style={DISPLAY.number}>
                {value}
            </p>
            <p className="mt-1 text-xs text-boli-muted">{hint}</p>
        </div>
    )
}

function FitCard({ title, items, good = false, reveal }: { title: string; items: readonly string[]; good?: boolean; reveal?: string }) {
    const Icon = good ? Check : X
    return (
        <div data-reveal={reveal} className="min-w-0 rounded-[22px] bg-white p-5 ring-1 ring-boli-line sm:p-6">
            <h3 className="text-[15px] font-semibold text-boli-ink">{title}</h3>
            <ul className="mt-4 grid gap-3 text-sm leading-6 text-boli-text">
                {items.map((t) => (
                    <li key={t} className="flex gap-2.5">
                        <Icon aria-hidden className={cn("mt-1 size-4 shrink-0", good ? "text-boli-sky-ink" : "text-boli-muted")} />
                        <span className="min-w-0">{t}</span>
                    </li>
                ))}
            </ul>
        </div>
    )
}
