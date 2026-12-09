import type { ReactNode } from "react"
import { DISPLAY } from "@repo/brand/type"
import { Kicker, TwoLine } from "@/components/public/section"

/*
 * The hero of the Models pages (plan/web/site/site-redesign-hearagent.md task 6, owner 2026-12-10: "show the product,
 * not a drawing of it"). PageHero's copy column (kicker, two-line Fraunces title, one line, actions) with a real-UI
 * piece on the right instead of a pixel vignette in a fixed-ratio frame: the model card on /models, boli-chat
 * answering in a chat frame on /models/boli-chat. On a phone the piece sits under the copy. The title is the LCP
 * element, so nothing here fades in.
 */
export function ModelHero({
    kicker,
    title,
    second,
    line,
    actions,
    note,
    aside,
}: {
    kicker: ReactNode
    title: ReactNode
    second?: ReactNode
    line: ReactNode
    actions?: ReactNode
    note?: ReactNode
    /** The real-UI piece beside the copy (a model card, a chat frame). */
    aside: ReactNode
}) {
    return (
        <header className="border-b border-boli-line bg-boli-ground">
            <div className="mx-auto grid w-full max-w-6xl items-center gap-10 px-4 pb-14 pt-10 sm:px-6 sm:pb-16 sm:pt-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.05fr)] lg:gap-14 lg:px-10 lg:pb-20 lg:pt-16">
                <div className="min-w-0">
                    <Kicker reveal={false}>{kicker}</Kicker>
                    <h1 className="mt-4 max-w-2xl text-[42px] leading-[1.02] text-boli-ink sm:text-[56px] sm:leading-[0.99] lg:text-[62px]" style={DISPLAY.display}>
                        <TwoLine first={title} second={second} />
                    </h1>
                    <p className="mt-5 max-w-xl font-sans text-base leading-7 text-boli-text sm:text-lg sm:leading-8">{line}</p>
                    {actions ? <div className="mt-7 flex flex-wrap items-center gap-2">{actions}</div> : null}
                    {note ? <p className="mt-4 text-sm text-boli-muted">{note}</p> : null}
                </div>
                <div className="min-w-0">{aside}</div>
            </div>
        </header>
    )
}
