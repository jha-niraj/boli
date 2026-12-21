import type { Metadata } from "next"
import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { cn } from "@repo/ui/lib/utils"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { BRAND } from "@repo/boli"
import { CtaBand } from "@/app/_landing/cta-band"
import { JsonLd } from "@/components/json-ld"
import { DEPLOY_OPTIONS, DeployOptions, StageBadge } from "@/components/public/business/deploy-options"
import { AgreementSection } from "@/components/public/business/agreement"
import { BUSINESS_FAQ } from "@/components/public/business/business-faq"
import { FaqSection } from "@/components/public/faq-section"
import { ProductHero } from "@/components/public/product-hero"
import { ClaySlot, type ClayPicture } from "@/components/public/clay-slot"
import { Band, SectionHead } from "@/components/public/section"
import { ROUTES } from "@/lib/routes"
import { breadcrumbSchema, enterpriseServiceSchema, faqSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { BANK_POINTS, BILL, PRICE_FAQ, START } from "./_content"

/** A clay picture for "How we start", unset until the file exists: /clay/enterprise-start.webp, 16:10. */
const START_PICTURE: ClayPicture | undefined = { src: "/clay/enterprise-start.webp", w: 1194, h: 672, alt: "A business owner in a dhaka topi talks through his work with a Boli team member at a laptop, the glowing cube on the table between them" }

/*
 * /enterprise - how we deploy a model for one business and what is on the bill (owner, 2026-12-21,
 * plan/web/site/business-story.md). No figures: a machine per customer has not been costed, so the page explains each
 * line and what moves it, and the quote follows a call.
 */
export const metadata: Metadata = pageMeta({
    title: "Enterprise: a model of your own",
    description: "How Boli deploys an open AI model for one business: where it can run, what is on the bill, what moves the price, and how we start.",
    path: ROUTES.enterprise,
})

const QUESTIONS = [...PRICE_FAQ, ...BUSINESS_FAQ]

const ROWS = [
    { key: "suits", label: "Good for" },
    { key: "runs", label: "Who looks after it" },
    { key: "data", label: "Where your data is" },
    { key: "pays", label: "How you pay" },
] as const

export default function EnterprisePage() {
    return (
        <>
            <JsonLd
                data={[
                    enterpriseServiceSchema(),
                    breadcrumbSchema([{ name: "Enterprise", path: ROUTES.enterprise }]),
                    faqSchema(QUESTIONS.map((f) => ({ q: f.q, a: typeof f.a === "string" ? f.a : "" })).filter((f) => f.a)),
                ]}
            />
            <ProductHero
                id="enterprise-hero"
                badge={
                    <>
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-emerald-600" />
                        <span className="truncate">{BRAND.announcement}</span>
                    </>
                }
                title="A model of your own,"
                second="with a bill you can read."
                line="Three lines on the quote, in rupees, agreed before any work starts."
                actions={
                    <>
                        <PillButton asChild size="lg">
                            <AppLink href={ROUTES.contactAbout("Enterprise")}>
                                Ask for a quote <ArrowRight aria-hidden strokeWidth={1.75} />
                            </AppLink>
                        </PillButton>
                        <PillButton asChild size="lg" variant="secondary" className="border-transparent">
                            <AppLink href="#bill">See what you pay for</AppLink>
                        </PillButton>
                    </>
                }
                scene={{
                    wide: { src: "/clay/enterprise-hero-wide.webp", w: 1264, h: 711 },
                    phone: { src: "/clay/enterprise-hero-phone.webp", w: 720, h: 1280 },
                    alt: "A business owner in a dhaka topi holds a glowing cube outside his small brick office, two colleagues at work through the window, a server glowing through the door and the stupa and mountains behind",
                    sky: "#cfdfe9",
                    edge: ["#e5e9ec", "#c8daea"],
                }}
            />

            <Band id="bill" tone="white" labelledBy="bill-title">
                <SectionHead kicker="What you pay for" id="bill-title" title="Three lines," second="nothing hidden under them." />
                <dl className="mt-12 border-b border-boli-line sm:mt-14">
                    {BILL.map((b, i) => (
                        <div key={b.name} data-reveal={String(i)} className="grid gap-x-10 gap-y-3 border-t border-boli-line py-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,4fr)_minmax(0,4fr)]">
                            <dt className="min-w-0">
                                <span className="block text-[28px] leading-tight text-boli-ink" style={DISPLAY.h3}>
                                    {b.name}
                                </span>
                                <span className="mt-1 block text-sm text-boli-sky-ink">{b.when}</span>
                            </dt>
                            <dd className="text-[15px] leading-7 text-boli-text">{b.covers}</dd>
                            <dd className="text-[15px] leading-7 text-boli-text">
                                <span className="block text-sm text-boli-muted">What moves the price</span>
                                {b.moves}
                            </dd>
                        </div>
                    ))}
                </dl>
                <p data-reveal="3" className="mt-5 max-w-2xl text-sm leading-6 text-boli-muted">
                    We do not print a starting price because a small job and a large one can differ many times over. You get the figures after one call.
                </p>
            </Band>

            <Band id="where" labelledBy="where-title">
                <SectionHead kicker="Where it runs" id="where-title" title="Four places," second="side by side." />
                <DeployOptions className="mt-12 sm:mt-14" />
                <ScrollArea orientation="horizontal" className="mt-3 rounded-3xl border border-boli-line bg-white">
                    <table className="w-full min-w-[860px] table-fixed text-left text-sm">
                        <caption className="sr-only">The four places a model can run, compared</caption>
                        <thead>
                            <tr className="border-b border-boli-line align-bottom">
                                <td className="w-[15%] px-5 py-4" />
                                {DEPLOY_OPTIONS.map((o) => (
                                    <th key={o.id} scope="col" className="px-4 py-4 font-semibold text-boli-ink">
                                        {o.title}
                                    </th>
                                ))}
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-boli-line">
                            <tr>
                                <th scope="row" className="px-5 py-4 font-normal leading-6 text-boli-muted">
                                    Ready
                                </th>
                                {DEPLOY_OPTIONS.map((o) => (
                                    <td key={o.id} className="px-4 py-4">
                                        <StageBadge stage={o.stage} />
                                    </td>
                                ))}
                            </tr>
                            {ROWS.map((r) => (
                                <tr key={r.key} className="align-top">
                                    <th scope="row" className="px-5 py-4 font-normal leading-6 text-boli-muted">
                                        {r.label}
                                    </th>
                                    {DEPLOY_OPTIONS.map((o) => (
                                        <td key={o.id} className="px-4 py-4 leading-6 text-boli-text">
                                            {o[r.key]}
                                        </td>
                                    ))}
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </ScrollArea>
            </Band>

            <Band id="start" tone="white" labelledBy="start-title">
                <div className={cn("grid gap-10 lg:gap-14", START_PICTURE && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center")}>
                    <SectionHead
                        kicker="How we start"
                        id="start-title"
                        title="One job first."
                        second="More when it earns it."
                        lead="You see the model work on your own examples before you sign anything bigger."
                    />
                    <ClaySlot picture={START_PICTURE} />
                </div>
                <ol className="mt-12 grid gap-x-8 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
                    {START.map((s, i) => (
                        <li key={s.title} data-reveal={String(i)} className="min-w-0 border-t-2 border-boli-ink py-5">
                            <h3 className="text-[22px] leading-tight text-boli-ink" style={DISPLAY.card}>
                                {i + 1}. {s.title}
                            </h3>
                            <p className="mt-2 text-sm leading-6 text-boli-text">{s.line}</p>
                        </li>
                    ))}
                </ol>
            </Band>

            <AgreementSection tone="ground">
                <div data-reveal="2" className="mt-12 grid gap-6 rounded-3xl bg-[#f4ece0] p-6 sm:p-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-12">
                    <div className="min-w-0">
                        <h3 className="text-[28px] leading-tight text-boli-ink" style={DISPLAY.h3}>
                            If you are a bank or a finance company
                        </h3>
                        <p className="mt-3 text-sm leading-6 text-boli-text">
                            These points come from the AI guidelines Nepal Rastra Bank published in December 2025. Rules can change, so we check the current version with your team before we start.
                        </p>
                    </div>
                    <ul className="grid content-start divide-y divide-boli-sky-ink/15 text-sm leading-6 text-boli-ink">
                        {BANK_POINTS.map((p) => (
                            <li key={p} className="py-3 first:pt-0 last:pb-0">
                                {p}
                            </li>
                        ))}
                    </ul>
                </div>
            </AgreementSection>

            <Band id="faq" tone="white" labelledBy="faq-title">
                <FaqSection
                    items={QUESTIONS}
                    line="What people ask before they ask for a quote."
                    contact={{ label: "Ask us something else", href: ROUTES.contactAbout("Enterprise") }}
                />
            </Band>
            <CtaBand
                title="Tell us one job"
                second="you would hand over today."
                line="Write it the way you would explain it to a new colleague. We will tell you whether a small model can do it."
                primary={{ label: "Ask for a quote", href: ROUTES.contactAbout("Enterprise") }}
                secondary={{ label: "Read the API docs", href: ROUTES.docs }}
            />
        </>
    )
}
