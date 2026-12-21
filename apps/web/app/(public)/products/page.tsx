import type { Metadata } from "next"
import type { ReactNode } from "react"
import { ArrowRight, Check } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { cn } from "@repo/ui/lib/utils"
import { PillButton } from "@repo/brand/pill-button"
import { QuietBadge } from "@repo/brand/quiet-badge"
import { DISPLAY } from "@repo/brand/type"
import { BOLI_CHAT, KURA, WELCOME_CREDITS } from "@repo/boli"
import { JAWAF_LIMITS } from "@repo/boli/jawaf"
import { CtaBand } from "@/app/_landing/cta-band"
import { JsonLd } from "@/components/json-ld"
import { DhakaBand, ProductHero } from "@/components/public/product-hero"
import { DocSlice, SpeechSlice } from "@/components/public/product-slices"
import { JAWAF_PRICE_LINE } from "@/components/public/pricing"
import { ProductTour } from "@/components/public/mocks/product-tour"
import { Band, revealStep, SectionHead } from "@/components/public/section"
import { SKY_DECORATION, SKY_TEXT } from "@/components/public/tokens"
import { ROUTES } from "@/lib/routes"
import { breadcrumbSchema, collectionPageSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { KuraCardFrame } from "../kura/_components/kura-mocks"
import { WebsiteBubble } from "../jawaf/_mocks"

/*
 * /products (owner, 2026-11-25): the index of what Boli makes. Real-UI pass (owner 2026-12-10, plan
 * plan/web/site/site-redesign-hearagent.md task 5): the full-screen hero keeps the day valley (the brand moment); the
 * two product cards now show the product - Kura's chat in an app frame, Jawaf's chat bubble on a website - instead of
 * pixel scenes, each with a one-line promise, three bullets and a button to its own page (/kura, /jawaf). Then the one
 * account they share as the product tour (Kura, API keys, Usage, Jawaf), a Dhaka band, and Kagaj and Swar quieter as
 * "Later" with a link to the roadmap on About. The API is one line under the cards (it has the Docs). Every title is
 * two lines with an italic second line. Nothing here says Jawaf is live or has customers.
 */

const DESCRIPTION = `Kura, a chat in Nepali, Romanized Nepali and English, is live. Jawaf, answers for your customers from your own website and facts, is in pilot.`

export const metadata: Metadata = pageMeta({ title: "Products", description: DESCRIPTION, path: ROUTES.products })

type Main = {
    id: "kura" | "jawaf"
    name: string
    gloss: string
    stage: "Live" | "In pilot"
    promise: string
    bullets: readonly string[]
    cta: { label: string; href: string }
    /** The product, drawn as its real UI (divs and spans, role="img" inside). */
    visual: ReactNode
}

const MAIN: readonly Main[] = [
    {
        id: "kura",
        name: KURA.name,
        gloss: "कुरा - conversation",
        stage: "Live",
        promise: "Ask in the words you already use - Nepali, Romanized Nepali, English or all three in one line.",
        bullets: [
            "Replies in the script you wrote in, on Boli's own open model",
            "Think mode, settings, and your chats saved to come back to",
            `${WELCOME_CREDITS} free credits to start, then pay per use in rupees`,
        ],
        cta: { label: `See ${KURA.name}`, href: ROUTES.kura },
        visual: <KuraCardFrame />,
    },
    {
        id: "jawaf",
        name: "Jawaf",
        gloss: "जवाफ - answer, for your business",
        stage: "In pilot",
        promise: "Answers your customers day and night, from your own website, files and prices - and says so when it does not know.",
        bullets: [
            `Learns your website (up to ${JAWAF_LIMITS.pagesPerBot} pages), your files and the facts you approve`,
            "A link and QR poster, a chat bubble for your website, or the API",
            `Planned price: ${JAWAF_PRICE_LINE}`,
        ],
        cta: { label: "See how Jawaf works", href: ROUTES.jawaf },
        visual: <WebsiteBubble />,
    },
]

const LATER = [
    {
        name: "Kagaj",
        gloss: "Images and PDFs to text and JSON",
        line: "Read scanned bills, forms and notices in Nepali, English or both, and get the text back - or the fields as JSON.",
        slice: <DocSlice />,
    },
    {
        name: "Swar",
        gloss: "Speech to text and text to speech",
        line: "Talk in Nepali and get text back; hear answers read aloud in a Nepali voice.",
        slice: <SpeechSlice size="lg" />,
    },
] as const

export default function ProductsPage() {
    return (
        <>
            <JsonLd
                data={[
                    collectionPageSchema({
                        name: "Boli products",
                        description: DESCRIPTION,
                        path: ROUTES.products,
                        items: MAIN.map((m) => ({ name: m.name, path: m.cta.href })),
                    }),
                    breadcrumbSchema([{ name: "Products", path: ROUTES.products }]),
                ]}
            />
            <ProductHero
                id="products-hero"
                badge={
                    <>
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-emerald-600" />
                        <span className="truncate">
                            {KURA.name} live - Jawaf in pilot
                        </span>
                    </>
                }
                title="One open model,"
                second="put to work."
                line={`Everything Boli makes runs on ${BOLI_CHAT.id}, our open model that reads the way Nepal types.`}
                actions={
                    <>
                        <PillButton asChild size="lg">
                            <AppLink href={ROUTES.kura}>
                                Meet {KURA.name} <ArrowRight aria-hidden strokeWidth={1.75} />
                            </AppLink>
                        </PillButton>
                        <PillButton asChild size="lg" variant="secondary" className="border-transparent">
                            <AppLink href={ROUTES.jawaf}>See Jawaf</AppLink>
                        </PillButton>
                    </>
                }
                scene={{
                    wide: { src: "/clay/hero-wide.webp", w: 1920, h: 1080 },
                    phone: { src: "/clay/hero-phone.webp", w: 720, h: 1280 },
                    alt: "A morning in the Kathmandu valley: a schoolgirl with her phone, a young woman at a laptop, an elder with a stick and a shopkeeper at her counter, the stupa and the mountains behind",
                    sky: "#d6e5f0",
                    edge: ["#edeff1", "#cce1ed"],
                }}
            />

            <Band id="now" tone="white" labelledBy="now-title">
                <SectionHead kicker="Today" id="now-title" title="Two products," second="one for you, one for your business." />
                <div className="mt-12 grid gap-3 sm:mt-14 lg:grid-cols-2">
                    {MAIN.map((m, i) => (
                        <article key={m.id} data-reveal={revealStep(i)} className="flex min-w-0 flex-col overflow-hidden rounded-[22px] bg-boli-sand p-3 ring-1 ring-boli-ink/[0.05]">
                            <div className="flex min-h-[280px] min-w-0 items-center justify-center rounded-[16px] bg-linear-to-b from-boli-sky-wash to-boli-ground/70 px-4 py-8 ring-1 ring-boli-line sm:px-8">
                                <div className="w-full min-w-0 max-w-md">{m.visual}</div>
                            </div>
                            <div className="flex flex-1 flex-col gap-3 px-3 pb-3 pt-6 sm:px-5 sm:pb-5">
                                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                                    <h3 className="text-[40px] leading-[1.02] text-boli-ink sm:text-[44px]" style={DISPLAY.h2}>
                                        {m.name}
                                    </h3>
                                    <QuietBadge tone={m.stage === "Live" ? "live" : "outline"}>{m.stage}</QuietBadge>
                                </div>
                                <p className="font-sans text-xs text-boli-muted">{m.gloss}</p>
                                <p className="text-[22px] leading-snug text-boli-ink" style={DISPLAY.card}>
                                    {m.promise}
                                </p>
                                <ul className="mt-1 grid gap-2">
                                    {m.bullets.map((b) => (
                                        <li key={b} className="flex min-w-0 items-start gap-2.5 font-sans text-sm leading-6 text-boli-text">
                                            <Check aria-hidden strokeWidth={1.75} className={cn("mt-1 size-4 shrink-0", SKY_TEXT)} />
                                            <span className="min-w-0">{b}</span>
                                        </li>
                                    ))}
                                </ul>
                                <div className="mt-auto pt-4">
                                    <PillButton asChild>
                                        <AppLink href={m.cta.href}>
                                            {m.cta.label} <ArrowRight aria-hidden />
                                        </AppLink>
                                    </PillButton>
                                </div>
                            </div>
                        </article>
                    ))}
                </div>
                <p data-reveal="2" className="mt-6 font-sans text-sm leading-6 text-boli-text">
                    Building your own app?{" "}
                    <AppLink href={ROUTES.doc("quickstart")} className={cn("cursor-pointer text-boli-ink underline decoration-1 underline-offset-4", SKY_DECORATION)}>
                        The same model is an OpenAI-compatible API
                    </AppLink>
                    , priced per token in rupees.
                </p>
            </Band>

            {/* The one account they share: the product tour (a Segmented switch is its only client part). */}
            <Band id="app" labelledBy="app-title">
                <SectionHead
                    align="center"
                    kicker="One account"
                    id="app-title"
                    title="Every product,"
                    second="one sign-in."
                    lead={`${KURA.name}, your API keys and your usage share one account and one balance in rupees. Jawaf (in pilot) sits beside them.`}
                />
                <ProductTour className="mt-10 sm:mt-12" />
            </Band>

            <DhakaBand />

            <Band id="later" tone="white" labelledBy="later-title" className="border-t-0">
                <SectionHead
                    kicker="Later"
                    id="later-title"
                    title="On the roadmap,"
                    second="not built yet."
                    lead="We will say so here, and in the changelog, when they are."
                />
                <div className="mt-10 grid gap-3 md:grid-cols-2 md:items-stretch">
                    {LATER.map((l, i) => (
                        <article key={l.name} data-reveal={revealStep(i)} className="flex min-w-0 flex-col rounded-[22px] bg-boli-sand p-3 ring-1 ring-boli-ink/[0.05]">
                            {/* One height for both drawings, each centred in it, so the names below line up (owner, 2026-12-10). */}
                            <div className="flex min-h-[260px] min-w-0 items-center rounded-[16px] bg-boli-ground/70 p-5 ring-1 ring-boli-line sm:p-6">
                                <div className="w-full min-w-0 opacity-85 saturate-[0.6]">{l.slice}</div>
                            </div>
                            <div className="grid flex-1 content-start gap-2 px-3 pb-3 pt-5 sm:px-4">
                                <div className="flex flex-wrap items-center gap-2">
                                    <h3 className="text-[15px] font-semibold text-boli-ink">{l.name}</h3>
                                    <QuietBadge tone="outline">Later</QuietBadge>
                                </div>
                                <p className="font-sans text-xs text-boli-muted">{l.gloss}</p>
                                <p className="font-sans text-sm leading-6 text-boli-text">{l.line}</p>
                            </div>
                        </article>
                    ))}
                </div>
                <AppLink
                    href={ROUTES.aboutRoadmap}
                    className={cn("mt-6 inline-flex cursor-pointer items-center gap-1.5 font-sans text-sm font-[450] text-boli-ink underline decoration-1 underline-offset-4", SKY_DECORATION)}
                >
                    See the roadmap <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                </AppLink>
            </Band>

            <CtaBand />
        </>
    )
}
