import { ArrowRight } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { SiteLink } from "@/components/site-link"
import { TwoLine } from "@/components/public/section"
import { ROUTES } from "@/lib/routes"
import { ClayArt, CLAY_GROUND } from "./clay-art"

/*
 * The landing's last ask, same words and links, in a warm card with the owner holding his model (the clay
 * figure) instead of the sky wash: no blue ground (owner, 2026-12-21).
 */
export function ClayClose() {
    return (
        <section aria-labelledby="close-title" className="scroll-mt-20 border-t border-boli-line bg-boli-ground px-4 py-20 sm:px-6 sm:py-24 lg:px-10">
            <div data-reveal="0" className="mx-auto grid max-w-6xl overflow-hidden rounded-[32px] lg:grid-cols-[minmax(0,1fr)_22rem]" style={{ background: CLAY_GROUND }}>
                <div className="min-w-0 px-6 py-12 sm:px-12 sm:py-16 lg:px-14">
                    <h2 id="close-title" className="max-w-xl text-[40px] leading-[1.04] text-boli-ink sm:text-[52px] sm:leading-[1.02]" style={DISPLAY.h2}>
                        <TwoLine first="Tell us one job" second="you would hand over today." />
                    </h2>
                    <p className="mt-4 max-w-xl text-[15px] leading-7 text-boli-text">
                        Write it the way you would explain it to a new colleague. We will tell you whether a small model can do it.
                    </p>
                    <div className="mt-8 flex flex-wrap gap-3">
                        <PillButton asChild size="lg">
                            <SiteLink href={ROUTES.contactAbout("Enterprise")}>
                                Tell us about your business <ArrowRight aria-hidden strokeWidth={1.75} />
                            </SiteLink>
                        </PillButton>
                        <PillButton asChild size="lg" variant="secondary">
                            <SiteLink href={ROUTES.enterprise}>See how it is priced</SiteLink>
                        </PillButton>
                    </div>
                </div>
                <div className={cn("relative hidden min-h-[22rem] lg:block")}>
                    <ClayArt id="owner" className="absolute inset-0 h-full" />
                </div>
            </div>
        </section>
    )
}
