import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { BRAND } from "@repo/boli"
import { TwoLine } from "@/components/public/section"
import { ROUTES } from "@/lib/routes"
import { HeroScene } from "./hero-scene"

/*
 * The landing's hero with the same words, badge and buttons, the pixel valley swapped for the clay valley
 * (owner, 2026-12-21). The picture fills the whole first screen, anchored to its bottom edge so the street and the
 * people always show; its empty sky carries the words. The ground behind it is the colour of the picture's top row,
 * so a screen taller than the picture shows more of the same sky, never an edge. A phone gets its own tall picture.
 * The headline is the LCP: static text over an eager picture, nothing fades in. The picture comes alive in
 * HeroScene (a short clip after the page has loaded, a slow drift while scrolling).
 */
const SKY_TOP = "#d8e6ee"

export function ClayHero() {
    return (
        <section aria-labelledby="hero-title" className="relative -mt-16 flex min-h-[100svh] flex-col overflow-hidden" style={{ background: SKY_TOP }}>
            <HeroScene />
            <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 pt-[6.5rem] text-center sm:px-6 sm:pt-28 lg:pt-32">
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
        </section>
    )
}
