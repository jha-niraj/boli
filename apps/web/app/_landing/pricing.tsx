import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { BOLI_CHAT } from "@repo/boli"
import { PricingCard } from "@/components/public/mocks/pricing-card"
import { JAWAF_PRICE_LINE } from "@/components/public/pricing"
import { Band, Kicker, revealStep, SectionHead } from "@/components/public/section"
import { SKY_DECORATION } from "@/components/public/tokens"
import { ROUTES } from "@/lib/routes"
import { BILL } from "../(public)/enterprise/_content"
import { CostCalculator } from "../(public)/pricing/_components/cost-calculator"

/*
 * Pricing on the landing (owner, 2026-12-21): two doors side by side, then what a month would cost. Left, the shared model -
 * the landing's facts and its pack switch, unchanged. Right, a model of your own - the three lines of the bill from the
 * Enterprise page, no figures (they depend on the job). Under both, the /pricing calculator, so "how much would I pay?"
 * has a number in rupees before anyone writes to us. Every price comes from @repo/boli.
 */

const LINK = `inline-flex cursor-pointer items-center gap-1.5 text-sm font-[450] text-boli-ink underline decoration-1 underline-offset-4 ${SKY_DECORATION}`

export function TwoDoorPricing() {
    const p = BOLI_CHAT.pricePerMillion
    return (
        <Band id="pricing" labelledBy="pricing-title">
            <SectionHead kicker="Pricing" id="pricing-title" title="Two ways in," second="both in rupees." />
            <div className="mt-12 grid gap-3 sm:mt-14 lg:grid-cols-2">
                <article data-reveal="1" className="flex min-w-0 flex-col rounded-3xl border border-boli-line bg-white p-6 sm:p-9">
                    <Kicker reveal={false}>Use the shared model</Kicker>
                    <h3 className="mt-3 text-[30px] leading-tight text-boli-ink sm:text-[34px]" style={DISPLAY.h3}>
                        Pay only for what you use.
                    </h3>
                    <dl className="mt-6 grid divide-y divide-boli-line border-y border-boli-line text-sm">
                        <div className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
                            <dt className="font-mono text-boli-ink">{BOLI_CHAT.id}</dt>
                            <dd className="text-boli-text">
                                Rs {p.input} per 1M input tokens, Rs {p.output} per 1M output
                            </dd>
                        </div>
                        <div className="grid gap-1 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-4">
                            <dt className="text-boli-ink">Jawaf (in pilot)</dt>
                            <dd className="text-boli-text">{JAWAF_PRICE_LINE}</dd>
                        </div>
                    </dl>
                    <p className="mt-4 text-sm text-boli-muted">1 credit = Rs 1. Credits never expire. No subscription.</p>
                    <div className="mt-8 flex justify-center">
                        <PricingCard />
                    </div>
                    <AppLink href={ROUTES.pricing} className={`${LINK} mt-8`}>
                        Every plan and price <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                    </AppLink>
                </article>

                <article data-reveal="2" className="flex min-w-0 flex-col rounded-3xl border border-boli-line bg-white p-6 sm:p-9">
                    <Kicker reveal={false}>A model of your own</Kicker>
                    <h3 className="mt-3 text-[30px] leading-tight text-boli-ink sm:text-[34px]" style={DISPLAY.h3}>
                        Three lines on the bill.
                    </h3>
                    <p className="mt-3 text-[15px] leading-7 text-boli-text">Quoted in rupees for your job, after we have tried it on your examples. Nothing is charged before you agree.</p>
                    <ol className="mt-6 grid divide-y divide-boli-line border-y border-boli-line">
                        {BILL.map((b, i) => (
                            <li key={b.name} data-reveal={revealStep(i + 2)} className="grid grid-cols-[2rem_minmax(0,1fr)] py-5">
                                <span aria-hidden className="text-lg tabular-nums text-boli-sky-ink" style={DISPLAY.card}>
                                    {i + 1}
                                </span>
                                <div className="min-w-0">
                                    <p className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                        <span className="text-[20px] leading-snug text-boli-ink" style={DISPLAY.card}>
                                            {b.name}
                                        </span>
                                        <span className="text-xs text-boli-muted">{b.when}</span>
                                    </p>
                                    <p className="mt-1 text-sm leading-6 text-boli-text">{b.covers}</p>
                                </div>
                            </li>
                        ))}
                    </ol>
                    <div className="mt-auto flex flex-wrap items-center gap-x-6 gap-y-3 pt-8">
                        <PillButton asChild>
                            <AppLink href={ROUTES.contactAbout("Enterprise")}>
                                Tell us about your business <ArrowRight aria-hidden strokeWidth={1.75} />
                            </AppLink>
                        </PillButton>
                        <AppLink href={ROUTES.enterprise} className={LINK}>
                            How it is priced <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                        </AppLink>
                    </div>
                </article>
            </div>

            <div className="mt-16 grid items-center gap-8 sm:mt-20 lg:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] lg:gap-16">
                <div className="min-w-0">
                    <Kicker>What a month would cost</Kicker>
                    <h3 data-reveal="1" className="mt-3 text-[30px] leading-tight text-boli-ink sm:text-[38px]" style={DISPLAY.h2}>
                        Move the slider to your
                        <span className="block font-[330] italic text-boli-ink/85">messages a day.</span>
                    </h3>
                    <p data-reveal="2" className="mt-4 max-w-md text-[15px] leading-7 text-boli-text">
                        Worked out from the shared model&apos;s real price, for a short message and its answer. A model of your own is quoted for its job instead.
                    </p>
                </div>
                <div data-reveal="2" className="min-w-0">
                    <CostCalculator />
                </div>
            </div>
        </Band>
    )
}
