import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { PillButton } from "@repo/brand/pill-button"
import { BRAND } from "@repo/boli"
import { CtaBand } from "@/app/_landing/cta-band"
import { PageHero } from "@/components/public/page-hero"
import { SIGNUP_URL } from "@/lib/app-links"
import { ROUTES } from "@/lib/routes"
import { DecisionsBand, FoundBand, PainsBand, PrinciplesBand, ProblemBand, RoadmapBand, StoryBand, TeamBand, TodayBand } from "./_components/about-sections"
import { ClayHeroArt, HERO_PICTURES } from "@/components/public/clay-slot"

/*
 * About (rebuilt 2026-12-10 in the new landing's patterns, plan/web/site/site-redesign-hearagent.md task 4): the hero,
 * then the story told twice - first in four pixel panels (moved here from the landing), then chapter by chapter with
 * real-UI drawings: the problem, the pain points, what we found, five decisions, where we are today; then the roadmap,
 * the principles, the team and a CTA. Every title is two lines with an italic second line. Facts unchanged from the
 * round-4 page (_components/about-data.ts). Bands alternate white / ground after the ground hero.
 */

export const metadata: Metadata = pageMeta({
    title: "About",
    description:
        "Why Boli exists: people in Nepal type Romanized Nepali, English and both, and no platform let you simply call an open model for it in rupees. So we built one.",
    path: "/about",
})

/** The team section shows placeholder people ("Your name here") for now. Set to false to hide it until real names exist. */
const SHOW_TEAM = true

export default function AboutPage() {
    return (
        <>
            <PageHero
                kicker={`About ${BRAND.name}`}
                title="We are building AI"
                second="that speaks the way Nepal types."
                line="An open model you can use today, in your own words, paid for in rupees. This is how we got here, what we found on the way, and what comes next."
                artAspect={`${HERO_PICTURES.about.w} / ${HERO_PICTURES.about.h}`}
                art={<ClayHeroArt picture={HERO_PICTURES.about} />}
            >
                <div className="flex flex-wrap gap-3">
                    <PillButton asChild>
                        {/* An in-page jump, not a navigation: a plain anchor. */}
                        <a href="#story">
                            Read the story <ArrowRight aria-hidden />
                        </a>
                    </PillButton>
                    <PillButton asChild variant="secondary">
                        <AppLink href={ROUTES.contact}>Write to us</AppLink>
                    </PillButton>
                </div>
            </PageHero>

            <StoryBand tone="white" />
            <ProblemBand tone="ground" />
            <PainsBand tone="white" />
            <FoundBand tone="ground" />
            <DecisionsBand tone="white" />
            <TodayBand tone="ground" />
            <RoadmapBand tone="white" />
            <PrinciplesBand tone="ground" />
            {SHOW_TEAM ? <TeamBand tone="white" /> : null}

            <CtaBand
                id="write"
                tone={SHOW_TEAM ? "ground" : "white"}
                title="Building something in Nepal?"
                second="Tell us what you need."
                line="The API, the Jawaf pilot, Enterprise volumes, a partnership or an idea. We read every message."
                primary={{ label: "Write to us", href: ROUTES.contact }}
                secondary={{ label: "Sign up free", href: SIGNUP_URL }}
            />
        </>
    )
}
