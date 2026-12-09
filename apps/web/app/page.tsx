import type { Metadata } from "next"
import { PublicShell } from "@/components/public/public-shell"
import { BRAND } from "@repo/boli"
import { CodeSection } from "./_landing/code-section"
import { CtaBand } from "./_landing/cta-band"
import { Faq } from "./_landing/faq"
import { Hero } from "./_landing/hero"
import { HowItWorks } from "./_landing/how-it-works"
import { Jawaf } from "./_landing/jawaf"
import { Pricing } from "./_landing/pricing"
import { Products } from "./_landing/products"
import { Showcase } from "./_landing/showcase"
import { Story } from "./_landing/story"
import { Tour } from "./_landing/tour"
import { Who } from "./_landing/who"
import { JsonLd } from "@/components/json-ld"
import { FAQ } from "@/components/public/faq-section"
import { faqSchema, serviceSchemas } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"

/**
 * The landing page (story order WF1, owner 2026-11-24; rebuilt with real-UI sections, owner 2026-12-10, plan
 * plan/web/site/site-redesign-hearagent.md): full-screen hero with the day valley -> the product in an app frame
 * (Showcase, standing on the next band) -> why Boli as a bento of real-UI cards -> products -> the app tour (Kura, API
 * keys, Usage, Jawaf) -> code in five languages -> who it's for -> Jawaf (in pilot) -> how it works, a screen per step
 * -> one pricing card with a pack switch -> FAQ -> CTA band -> the footer. Every section title is two lines with an
 * italic second line. Bands alternate after the sky hero: ground (showcase), white, ground, white, ground, white,
 * ground, white, ground, white (FAQ), ground (CTA). Light only. Server Components except the art reveals, the product
 * slices' motion, the tour and pricing switches, the FAQ accordion and the code tabs.
 */
export const metadata: Metadata = pageMeta({ title: `${BRAND.name} - ${BRAND.tagline}`, absoluteTitle: true, description: BRAND.description, path: "/" })

export default function LandingPage() {
    return (
        <PublicShell>
            <JsonLd data={[...serviceSchemas(), faqSchema(FAQ.map((f) => ({ q: f.q, a: typeof f.a === "string" ? f.a : "" })).filter((f) => f.a))]} />
            <Hero />
            <Showcase />
            <Story />
            <Products />
            <Tour />
            <CodeSection />
            <Who />
            <Jawaf />
            <HowItWorks />
            <Pricing />
            <Faq />
            <CtaBand />
        </PublicShell>
    )
}
