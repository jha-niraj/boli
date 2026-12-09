import type { ReactNode } from "react"
import { cn } from "@repo/ui/lib/utils"
import { DISPLAY } from "@repo/brand/type"
import { Kicker, TwoLine } from "@/components/public/section"

/**
 * The hero of a content index (/blog, /blog/topics, a topic hub, /guides, /changelog): PageHero's band and type - the
 * ground band, a kicker, the Fraunces title with an optional italic second line, one line - but the right column is
 * the page's own piece (the newest post as a card) instead of a framed vignette, and it may be left out. `before` sits
 * above the kicker (a breadcrumb). The title is the likely LCP element, so nothing here fades in.
 *
 * A hub's title is data (a topic's name): pass no `second` there - the italic line is for headings we write.
 */
export function IndexHero({
    kicker,
    title,
    second,
    line,
    before,
    aside,
    children,
}: {
    kicker: ReactNode
    title: ReactNode
    second?: ReactNode
    line: ReactNode
    before?: ReactNode
    aside?: ReactNode
    children?: ReactNode
}) {
    return (
        <header className="border-b border-boli-line bg-boli-ground font-sans">
            <div
                className={cn(
                    "mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:px-10 lg:pb-20 lg:pt-16",
                    aside ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14" : undefined,
                )}
            >
                <div className="min-w-0">
                    {before ? <div className="mb-6">{before}</div> : null}
                    <Kicker reveal={false}>{kicker}</Kicker>
                    <h1 className="mt-4 max-w-2xl text-[42px] leading-[1.02] text-boli-ink sm:text-[56px] sm:leading-[0.99] lg:text-[62px]" style={DISPLAY.display}>
                        <TwoLine first={title} second={second} />
                    </h1>
                    <p className="mt-5 max-w-xl text-base leading-7 text-boli-text sm:text-lg sm:leading-8">{line}</p>
                    {children ? <div className="mt-7">{children}</div> : null}
                </div>
                {aside ? <div className="min-w-0">{aside}</div> : null}
            </div>
        </header>
    )
}
