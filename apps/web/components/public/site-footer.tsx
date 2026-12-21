import { ArtRoot } from "@repo/brand/art/art-root"
import { ValleyWordmark } from "@repo/brand/art/footer/footer"
import { BoliLogo } from "@repo/brand/boli-logo"
import { BRAND } from "@repo/boli"
import { FOOTER_COLUMNS } from "./links"
import { SiteLink } from "@/components/site-link"

/**
 * F5 (owner pick, 2026-11-24): link columns above the big serif "Boli" filled with the day valley, which runs off the
 * bottom edge a little like a signature on the last line. Only real links.
 *
 * Drawn on a grid (owner review, 2026-12-10: a short rule "hanging" in the middle looked unfinished): every horizontal
 * rule runs edge to edge across the page, the content column has a vertical line on each side, and the brand and each
 * link column are cells divided by hairlines (a 1px gap over the line colour, so the lines follow any layout).
 */
export function SiteFooter() {
    const cell = "bg-boli-ground px-5 py-8 sm:px-8 sm:py-10"
    return (
        <footer className="relative mt-auto overflow-hidden border-t border-boli-line bg-boli-ground font-sans">
            <div className="border-b border-boli-line">
                <div className="mx-auto grid w-full max-w-6xl grid-cols-2 gap-px border-x border-boli-line bg-boli-line md:grid-cols-[1.4fr_1fr_1fr_1fr]">
                    <div className={`${cell} col-span-2 flex flex-col gap-3 md:col-span-1`}>
                        <BoliLogo size={24} />
                        <p className="max-w-xs text-sm leading-6 text-boli-muted">{BRAND.tagline}. Open models, priced in rupees, built in Nepal.</p>
                    </div>
                    {FOOTER_COLUMNS.map((col, i) => (
                        // On a phone the last of three columns spans the row, so no empty cell shows the line colour.
                        <div key={col.title} className={`${cell} ${i === FOOTER_COLUMNS.length - 1 && FOOTER_COLUMNS.length % 2 === 1 ? "col-span-2 md:col-span-1" : ""}`}>
                            <h2 className="text-xs text-boli-muted">{col.title}</h2>
                            {/* Phones: each link is a 40px row (tap target); from md the rows close up to the desktop rhythm. */}
                            <ul className="mt-2 md:mt-4 md:space-y-2.5">
                                {col.links.map((l) => (
                                    <li key={l.label}>
                                        <SiteLink href={l.href} className="flex min-h-10 cursor-pointer items-center text-sm text-boli-text transition-colors hover:text-boli-ink md:inline md:min-h-0">
                                            {l.label}
                                        </SiteLink>
                                    </li>
                                ))}
                            </ul>
                        </div>
                    ))}
                </div>
            </div>
            <div className="border-b border-boli-line">
                <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 border-x border-boli-line px-5 py-5 text-xs text-boli-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
                    <span>
                        {BRAND.name} - {BRAND.tagline}. Built in Nepal, for Nepal.
                    </span>
                    <span>Prices in NPR. 1 credit = Rs 1.</span>
                </div>
            </div>
            <ArtRoot className="mx-auto -mb-[3%] max-w-7xl px-3 pt-10 sm:px-6">
                <ValleyWordmark />
            </ArtRoot>
        </footer>
    )
}
