import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { ADD_CREDITS_MIN, BOLI_CHAT } from "@repo/boli"
import { PricingCard } from "@/components/public/mocks/pricing-card"
import { JAWAF_PRICE_LINE } from "@/components/public/pricing"
import { Band, SectionHead } from "@/components/public/section"
import { SKY_DECORATION } from "@/components/public/tokens"
import { BILLING_URL } from "@/lib/app-links"
import { ROUTES } from "@/lib/routes"

/*
 * Pricing (owner pick, 2026-12-10, idea block 6): ONE card with a pack switch instead of five pack cards in a row. The
 * left column keeps today's facts - the token prices, Jawaf's planned price, "1 credit = Rs 1, never expire, no
 * subscription" - plus the two ways past the packs: any amount in Billing, and Enterprise. All numbers from @repo/boli.
 * The full pack grid with the custom amount input (components/public/pricing-packs.tsx) stays on /kura.
 */

const LINK = `inline-flex cursor-pointer items-center gap-1.5 text-sm font-[450] text-boli-ink underline decoration-1 underline-offset-4 ${SKY_DECORATION}`

export function Pricing() {
    const p = BOLI_CHAT.pricePerMillion
    return (
        <Band id="pricing" labelledBy="pricing-title" innerClassName="grid items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,28rem)] lg:gap-16">
            <div className="min-w-0">
                <SectionHead kicker="Pricing" id="pricing-title" title="Pay in rupees." second="Only for what you use." />
                <dl data-reveal="2" className="mt-8 grid max-w-xl divide-y divide-boli-line border-y border-boli-line text-sm">
                    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                        <dt className="font-mono text-boli-ink">{BOLI_CHAT.id}</dt>
                        <dd className="text-boli-text">
                            Rs {p.input} per 1M input tokens, Rs {p.output} per 1M output
                        </dd>
                    </div>
                    <div className="grid gap-1 py-3 sm:grid-cols-[10rem_minmax(0,1fr)] sm:gap-4">
                        <dt className="text-boli-ink">Jawaf (in pilot)</dt>
                        <dd className="text-boli-text">{JAWAF_PRICE_LINE}</dd>
                    </div>
                </dl>
                <p data-reveal="2" className="mt-4 text-sm text-boli-muted">
                    1 credit = Rs 1. Credits never expire. No subscription.
                </p>
                <div data-reveal="3" className="mt-6 flex flex-wrap gap-x-6 gap-y-3">
                    <a href={BILLING_URL()} className={LINK}>
                        Any amount from Rs {ADD_CREDITS_MIN.toLocaleString("en-US")} <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                    </a>
                    <AppLink href={ROUTES.contactAbout("Enterprise")} className={LINK}>
                        Enterprise - talk to us <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                    </AppLink>
                </div>
            </div>
            <div data-reveal="1" className="flex min-w-0 justify-center lg:justify-end">
                <PricingCard />
            </div>
        </Band>
    )
}
