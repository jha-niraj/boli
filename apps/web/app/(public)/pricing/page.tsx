import type { Metadata } from "next"
import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { BOLI_CHAT, formatRupees, KURA, WELCOME_CREDITS } from "@repo/boli"
import { JAWAF_PRICES } from "@repo/boli/jawaf"
import { CtaBand } from "@/app/_landing/cta-band"
import { JsonLd } from "@/components/json-ld"
import { FAQ, FaqSection } from "@/components/public/faq-section"
import { PricingPacks } from "@/components/public/pricing-packs"
import { Band, Kicker, Lead, SectionHead, TwoLine } from "@/components/public/section"
import { ROUTES } from "@/lib/routes"
import { apiServiceSchema, breadcrumbSchema, faqSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { CLAY_GROUND } from "@/components/public/tokens"
import { BILL } from "../enterprise/_content"
import { CostCalculator } from "./_components/cost-calculator"

/*
 * /pricing - the app's Billing > Plans, public (owner, 2026-12-21: "I want this page on web as well"). The same packs
 * from @repo/boli, open to anyone; the buttons go to Billing in the app, which is where the balance and the payment live
 * (they need a signed-in person, and this site has no session). Then every price we charge, a calculator for the shared
 * model, and what a model of your own is billed for. The packs come first: that is what people open a pricing page for.
 */
export const metadata: Metadata = pageMeta({
    title: "Pricing",
    description: `Boli's prices in Nepali rupees: credit packs from Rs 100, per-token prices for the open model, Jawaf, and a model of your own. ${WELCOME_CREDITS} free credits to start.`,
    path: ROUTES.pricing,
})

const p = BOLI_CHAT.pricePerMillion
const PRICES: readonly { group: string; note?: string; rows: readonly { what: string; price: string }[] }[] = [
    {
        group: `${BOLI_CHAT.id}, in ${KURA.name} and the API`,
        rows: [
            { what: "What you send, per 1 million tokens", price: `Rs ${p.input}` },
            { what: "What it writes, per 1 million tokens", price: `Rs ${p.output}` },
        ],
    },
    {
        group: "Jawaf",
        note: "In pilot. These are the planned prices.",
        rows: [
            { what: `Answers to visitors, first ${JAWAF_PRICES.freeAnswersPerMonth} each month`, price: "Free" },
            { what: "Each answer after that", price: formatRupees(JAWAF_PRICES.answerMicro) },
            { what: `Reading your website, first ${JAWAF_PRICES.freePagesPerBot} pages`, price: "Free" },
            { what: "Each web page after that, read once", price: formatRupees(JAWAF_PRICES.pageMicro) },
            { what: "Each page of a file you upload", price: formatRupees(JAWAF_PRICES.filePageMicro) },
            { what: "Removing \"Powered by Boli\", per month", price: formatRupees(JAWAF_PRICES.brandingMonthlyMicro) },
        ],
    },
]

/** The landing's questions about money, in this order. Matched by text, so a question reworded there drops out here. */
const MONEY = ["How do credits work?", "Do credits expire?", "Can I pay with eSewa or Khalti?", "What are the rate limits?", "Can I use the OpenAI SDK?", "What happens to my data?"]
const QUESTIONS = MONEY.flatMap((q) => FAQ.filter((f) => f.q === q))

export default function PricingPage() {
    return (
        <>
            <JsonLd
                data={[
                    apiServiceSchema(),
                    breadcrumbSchema([{ name: "Pricing", path: ROUTES.pricing }]),
                    faqSchema(QUESTIONS.map((f) => ({ q: f.q, a: typeof f.a === "string" ? f.a : "" })).filter((f) => f.a)),
                ]}
            />
            <section id="plans" aria-labelledby="pricing-title" className="-mt-16 px-4 pb-20 pt-32 sm:px-6 sm:pb-24 sm:pt-36 lg:px-10" style={{ background: `linear-gradient(180deg, ${CLAY_GROUND}, #f7f5f3 55%, #ffffff)` }}>
                <div className="mx-auto max-w-6xl">
                    <div className="flex items-center justify-between gap-8">
                        <div className="min-w-0">
                            <Kicker reveal={false}>Pricing</Kicker>
                            <h1 id="pricing-title" className="mt-3 text-[46px] leading-[1.0] text-boli-ink sm:text-[68px] sm:leading-[0.97]" style={DISPLAY.display}>
                                <TwoLine first="Pay in rupees." second="Only for what you use." />
                            </h1>
                            <Lead reveal={false} className="max-w-xl">
                                1 credit is Rs 1, and credits never expire. Pay with eSewa or Khalti, with nothing to cancel later.
                            </Lead>
                        </div>
                        {/* A clay khutruke (owner, 2026-12-21). Its white ground multiplies into the warm band, so no box shows. */}
                        {/* eslint-disable-next-line @next/next/no-img-element -- a static file in public/, sized; the site has no image loader */}
                        <img
                            src="/clay/pricing-khutruke.webp"
                            alt="A clay khutruke, the Nepali coin bank, with three coins beside it"
                            width={1024}
                            height={1024}
                            decoding="async"
                            className="pointer-events-none hidden size-64 shrink-0 mix-blend-multiply md:block lg:size-80"
                        />
                    </div>
                    <div className="mt-10">
                        {/* The pack cards are h3s: this keeps the outline h1 > h2 > h3 without changing the look. */}
                        <h2 className="sr-only">Credit packs</h2>
                        <PricingPacks />
                    </div>
                </div>
            </section>

            <Band id="prices" labelledBy="prices-title" innerClassName="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
                <div className="min-w-0 self-start lg:sticky lg:top-28">
                    <SectionHead kicker="Every price" id="prices-title" title="What a credit" second="is spent on." titleClassName="sm:text-[48px]" />
                    <Lead className="max-w-sm">A token is a piece of a word. A short message and its answer use a few hundred.</Lead>
                </div>
                <div className="grid min-w-0 gap-10">
                    {PRICES.map((g) => (
                        <div key={g.group} data-reveal="1" className="min-w-0">
                            <h3 className="text-[24px] leading-tight text-boli-ink" style={DISPLAY.card}>
                                {g.group}
                            </h3>
                            {g.note ? <p className="mt-1 text-sm text-boli-muted">{g.note}</p> : null}
                            <dl className="mt-4 divide-y divide-boli-line border-y border-boli-line">
                                {g.rows.map((r) => (
                                    <div key={r.what} className="flex items-baseline justify-between gap-6 py-3.5 text-[15px]">
                                        <dt className="min-w-0 text-boli-text">{r.what}</dt>
                                        <dd className="shrink-0 tabular-nums text-boli-ink">{r.price}</dd>
                                    </div>
                                ))}
                            </dl>
                        </div>
                    ))}
                </div>
            </Band>

            <Band id="estimate" tone="white" labelledBy="estimate-title" innerClassName="grid items-center gap-12 lg:grid-cols-2 lg:gap-16">
                <div className="min-w-0">
                    <SectionHead kicker="Work it out" id="estimate-title" title="See what a month" second="would cost you." />
                    <Lead>Move the slider to about how many messages you get. The answer comes straight from the prices above.</Lead>
                </div>
                <div data-reveal="1" className="min-w-0">
                    <CostCalculator />
                </div>
            </Band>

            <Band id="own" labelledBy="own-title" innerClassName="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
                <div className="min-w-0">
                    <SectionHead kicker="Enterprise" id="own-title" title="A model of your own" second="is priced for your work." titleClassName="sm:text-[48px]" />
                    <Lead className="max-w-sm">Three lines on one quote, in rupees, after one call.</Lead>
                    <div data-reveal="3" className="mt-8">
                        <PillButton asChild size="lg">
                            <AppLink href={ROUTES.enterprise}>
                                See how it is priced <ArrowRight aria-hidden strokeWidth={1.75} />
                            </AppLink>
                        </PillButton>
                    </div>
                </div>
                <dl className="self-center border-b border-boli-line">
                    {BILL.map((b) => (
                        <div key={b.name} className="flex items-baseline justify-between gap-6 border-t border-boli-line py-5">
                            <dt className="text-[24px] leading-tight text-boli-ink" style={DISPLAY.card}>
                                {b.name}
                            </dt>
                            <dd className="shrink-0 text-sm text-boli-sky-ink">{b.when}</dd>
                        </div>
                    ))}
                </dl>
            </Band>

            <Band id="faq" tone="white" labelledBy="faq-title">
                <FaqSection items={QUESTIONS} line="Credits, payments, limits and what we keep." />
            </Band>
            <CtaBand />
        </>
    )
}
