import type { ReactNode } from "react"
import { ArrowRight } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { WELCOME_CREDITS } from "@repo/boli"
import { ROUTES } from "@/lib/routes"
import { SIGNUP_URL } from "@/lib/app-links"
import { SiteLink } from "@/components/site-link"
import { TwoLine } from "@/components/public/section"

type CtaLink = { label: string; href: string }

/**
 * The last ask before the footer, on the clay valley (owner, 2026-12-21: "keep the image as background of this cta
 * itself so we are not taking too much space" - the valley was a separate strip above the footer). The card's ground
 * is the picture's sky, left to right; the words sit on it and the valley runs along the card's bottom at full width,
 * fading in at its top. The free credits, Sign up and Talk to us. No crimson. A product page passes its own title,
 * line and two links (an app URL from lib/app-links.ts or a site path - SiteLink picks the tag), optionally `children`
 * under the line (the /jawaf pilot's three points) and the band's `tone` to keep the rhythm.
 */
/** The valley picture's top row, left to right, so the card and the picture meet without a seam. */
const VALLEY_SKY = "linear-gradient(90deg, #ecf1f2, #d6e5f0 50%, #cee0ef)"

const DEFAULT_TITLE = `Start with ${WELCOME_CREDITS} free credits,`
const DEFAULT_SECOND = "and your first answer today."

export function CtaBand({
    title,
    second,
    line = "No card. Verify your email and make your first call in a minute.",
    primary = { label: "Sign up free", href: SIGNUP_URL },
    secondary = { label: "Talk to us", href: ROUTES.contact },
    tone = "ground",
    id = "cta",
    children,
}: {
    title?: string
    /** The italic second line (owner, 2026-12-10). The default title brings its own; a custom title passes one. */
    second?: string
    line?: string
    primary?: CtaLink
    secondary?: CtaLink
    tone?: "ground" | "white"
    id?: string
    children?: ReactNode
}) {
    const heading = title ?? DEFAULT_TITLE
    const italic = title === undefined ? (second ?? DEFAULT_SECOND) : second
    return (
        <section id={id === "cta" ? undefined : id} aria-labelledby={`${id}-title`} className={cn("scroll-mt-20 border-t border-boli-line px-4 py-20 sm:px-6 sm:py-24 lg:px-10", tone === "white" ? "bg-white" : "bg-boli-ground")}>
            <div data-reveal="0" className="relative mx-auto max-w-6xl overflow-hidden rounded-[32px]" style={{ background: VALLEY_SKY }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- a static file in public/, sized; the site has no image loader */}
                <img
                    src="/clay/footer-strip.webp"
                    alt=""
                    width={1344}
                    height={756}
                    loading="lazy"
                    decoding="async"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-auto w-full [mask-image:linear-gradient(to_bottom,transparent,black_18%)]"
                />
                <div className="relative flex flex-col items-start justify-between gap-8 px-6 pt-12 sm:px-12 sm:pt-16 lg:flex-row lg:items-center lg:gap-10 lg:px-14">
                    <div className="min-w-0">
                        <h2 id={`${id}-title`} className="max-w-xl text-[40px] leading-[1.04] text-boli-ink sm:text-[52px] sm:leading-[1.02]" style={DISPLAY.h2}>
                            <TwoLine first={heading} second={italic} />
                        </h2>
                        <p className="mt-4 max-w-xl text-[15px] leading-7 text-boli-ink">{line}</p>
                        {children}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-3">
                        <PillButton asChild size="lg">
                            <SiteLink href={primary.href}>
                                {primary.label} <ArrowRight aria-hidden strokeWidth={1.75} />
                            </SiteLink>
                        </PillButton>
                        <PillButton asChild size="lg" variant="secondary">
                            <SiteLink href={secondary.href}>{secondary.label}</SiteLink>
                        </PillButton>
                    </div>
                </div>
                {/* Room for the valley below the words: from the mountain tops down it takes 35% of its width. */}
                <div aria-hidden="true" className="aspect-[1344/470]" />
            </div>
        </section>
    )
}
