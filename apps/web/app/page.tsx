import type { Metadata } from "next"
import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { BRAND } from "@repo/boli"
import { AgreementSection } from "@/components/public/business/agreement"
import { BUSINESS_FAQ } from "@/components/public/business/business-faq"
import { DeployOptions } from "@/components/public/business/deploy-options"
import { FAQ, FaqSection } from "@/components/public/faq-section"
import { ProductCards } from "@/components/public/product-cards"
import { DhakaBand } from "@/components/public/product-hero"
import { PublicShell } from "@/components/public/public-shell"
import { Band, SectionHead } from "@/components/public/section"
import { SKY_DECORATION } from "@/components/public/tokens"
import { ROUTES } from "@/lib/routes"
import { faqSchema, serviceSchemas } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { JsonLd } from "@/components/json-ld"
import { CodeSection } from "./_landing/code-section"
import { HowItWorks } from "./_landing/how-it-works"
import { Jawaf } from "./_landing/jawaf"
import { Story } from "./_landing/story"
import { BottomBar } from "./_landing/bottom-bar"
import { ClayArt, CLAY_GROUND } from "./_landing/clay-art"
import { ClayClose } from "./_landing/close"
import { ClayHero } from "./_landing/hero"
import { ClayJawafArt } from "./_landing/jawaf-art"
import { Jobs } from "./_landing/jobs"
import { Journey } from "./_landing/journey"
import { TwoDoorPricing } from "./_landing/pricing"

/*
 * The landing page, told from a business's side (owner, 2026-12-21; plan/web/site/business-story.md for the story,
 * plan/web/site/landing-clay.md for the look). The clay valley hero, alive -> the everyday jobs with clay people ->
 * what we do, told by one model card that changes as you scroll -> where it runs -> the products -> why Boli ->
 * Jawaf in its clay shop -> what we put in writing -> the developer's door: the API, a key in a minute -> pricing as
 * two doors with a month estimate -> questions -> the close with the owner holding his model; a bar with the one ask
 * stays at the bottom. Warm and light, Fraunces headings; the pictures are webp in public/clay.
 */
export const metadata: Metadata = pageMeta({ title: `${BRAND.name} - ${BRAND.tagline}`, absoluteTitle: true, description: BRAND.description, path: "/" })

/** Credits, limits and the SDK are answered on /pricing and in the docs; a business does not need them here. */
const ON_PRICING = ["How do credits work?", "Do credits expire?", "Can I use the OpenAI SDK?", "What are the rate limits?"]
const QUESTIONS = [...FAQ.slice(0, 1), ...BUSINESS_FAQ, ...FAQ.slice(1).filter((f) => !ON_PRICING.includes(f.q))]

export default function LandingPage() {
    return (
        <PublicShell>
            <JsonLd data={[...serviceSchemas(), faqSchema(QUESTIONS.map((f) => ({ q: f.q, a: typeof f.a === "string" ? f.a : "" })).filter((f) => f.a))]} />
            <ClayHero />
            <DhakaBand />
            <Jobs />
            <Journey />
            <Band id="where" tone="white" labelledBy="where-title">
                <SectionHead kicker="Where it runs" id="where-title" title="Our machines or yours." second="You choose who holds the keys." />
                <DeployOptions className="mt-12 sm:mt-14" />
                <AppLink data-reveal="2" href={ROUTES.enterprise} className={`mt-8 inline-flex cursor-pointer items-center gap-1.5 text-sm font-[450] text-boli-ink underline decoration-1 underline-offset-4 ${SKY_DECORATION}`}>
                    What each one includes and how it is priced <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                </AppLink>
            </Band>
            <Band id="products" labelledBy="products-title">
                <SectionHead kicker="Products" id="products-title" title="Start with a product," second="or build on the same models." />
                <ProductCards className="mt-12 sm:mt-14" />
            </Band>
            <Story />
            <Jawaf art={<ClayJawafArt />} />
            <AgreementSection
                aside={
                    <div data-reveal="2" className="mt-8 hidden max-w-[18rem] overflow-hidden rounded-3xl lg:block" style={{ background: CLAY_GROUND }}>
                        <ClayArt id="guide" />
                    </div>
                }
            />
            <CodeSection />
            <HowItWorks />
            <TwoDoorPricing />
            <Band id="faq" tone="white" labelledBy="faq-title">
                <FaqSection
                    items={QUESTIONS}
                    line="What a business asks first, then our models, payments and what we keep."
                    contact={{ label: "Ask us about your business", href: ROUTES.contactAbout("Enterprise") }}
                />
            </Band>
            <ClayClose />
            <BottomBar />
        </PublicShell>
    )
}
