import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { ArtRoot } from "@repo/brand/art/art-root"
import { VALLEY_DAY } from "@repo/brand/art/valley/palette"
import { ValleyHero } from "@repo/brand/art/valley/valley"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { TwoLine } from "@/components/public/section"
import { BRAND } from "@repo/boli"
import { ROUTES } from "@/lib/routes"

/*
 * The hero (owner's pick, 2026-12-21, plan/web/site/business-story.md): the whole first screen, sliding up under the
 * sticky nav (-mt-16), speaking to a business. The day valley fills the bottom - wide from sm up, the portrait crop on a
 * phone - and the ground above is its own top sky colour. The banner keeps its whole shape (240:70); extra height on a
 * tall screen goes to the sky. The badge says our stage plainly. The headline is the LCP: static, no fade-in.
 */
export function Hero() {
    return (
        <section aria-labelledby="hero-title" className="relative -mt-16 flex min-h-[100svh] flex-col overflow-hidden" style={{ background: VALLEY_DAY.sky0 }}>
            <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pt-[4.5rem] text-center sm:px-6 sm:pb-6 sm:pt-24">
                <p className="inline-flex h-7 max-w-full items-center gap-2 truncate rounded-full bg-white/80 px-3 text-xs text-boli-text">
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-emerald-600" />
                    <span className="truncate">{BRAND.announcement}</span>
                </p>
                <h1 id="hero-title" className="mt-4 text-[42px] leading-[1.0] text-boli-ink sm:mt-5 sm:text-[60px] sm:leading-[0.98] lg:text-[72px]" style={DISPLAY.display}>
                    <TwoLine first="Your business," second="its own AI." />
                </h1>
                <p className="mt-4 max-w-xl text-base leading-7 text-boli-ink sm:mt-5 sm:text-lg sm:leading-8">
                    We take an open model, fit it to how your business works, and run it for you. In the languages your customers write, priced in rupees.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:mt-6">
                    <PillButton asChild size="lg">
                        <AppLink href={ROUTES.contactAbout("Enterprise")}>
                            Tell us about your business <ArrowRight aria-hidden strokeWidth={1.75} />
                        </AppLink>
                    </PillButton>
                    <PillButton asChild size="lg" variant="secondary" className="border-transparent">
                        <AppLink href="#yours">See what we do</AppLink>
                    </PillButton>
                </div>
            </div>
            <ArtRoot className="pointer-events-none relative hidden aspect-[240/70] w-full shrink-0 sm:block">
                <ValleyHero variant="day" crop="banner" preserve="xMidYMax slice" className="absolute inset-0 block h-full w-full" />
            </ArtRoot>
            <ArtRoot className="pointer-events-none relative aspect-[96/110] w-full shrink-0 sm:hidden">
                <ValleyHero variant="day" crop="portrait" preserve="xMidYMax slice" className="absolute inset-0 block h-full w-full" />
            </ArtRoot>
        </section>
    )
}
