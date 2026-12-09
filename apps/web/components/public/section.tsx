import type { ReactNode } from "react"
import { cn } from "@repo/ui/lib/utils"
import { DISPLAY } from "@repo/brand/type"
import { SKY_TEXT } from "./tokens"

/*
 * The rhythm every public section shares (WF1, approved 2026-11-24): a small sky kicker, a Fraunces Soft headline, an
 * optional lead line. Weights stay light (nothing above 500); sentence case; no uppercase eyebrows.
 *
 * Two-line headings (owner, 2026-12-10, every public page): an upright first line says what it is, an italic, lighter
 * second line carries the feeling ("AI that speaks" / "the way Nepal types."). Pass `second` to SectionTitle, PageHero,
 * ProductHero, CtaBand or FaqSection, or wrap your own heading text in `TwoLine`. Plain hyphens, no full stop needed on
 * the first line; the second line usually ends with one.
 *
 * Each one fades up as it scrolls in (`data-reveal`, staggered kicker -> title -> lead; reveal.css). Pass
 * `reveal={false}` for anything that may be the LCP element (a page hero).
 */

export function Kicker({ children, className, reveal = true }: { children: ReactNode; className?: string; reveal?: boolean }) {
    return (
        <p data-reveal={reveal ? "0" : undefined} className={cn("font-sans text-sm font-[450] tracking-[0.01em]", SKY_TEXT, className)}>
            {children}
        </p>
    )
}

/** The italic second line's look, for a heading that cannot use `TwoLine` (it inherits size, family and colour). */
export const TWO_LINE_SECOND = "block font-[330] italic text-boli-ink/85"

/**
 * The text of a two-line heading: `first` upright on its own line, `second` italic and lighter below it. Put it INSIDE
 * the heading element (it renders spans, never a heading of its own), so the font size and family come from there.
 * Without `second` it renders `first` alone, so a caller can pass an optional second line straight through.
 */
export function TwoLine({ first, second, secondClassName }: { first: ReactNode; second?: ReactNode; secondClassName?: string }) {
    if (second === undefined || second === null || second === "") return <>{first}</>
    return (
        <>
            <span className="block">{first}</span>
            <em className={cn(TWO_LINE_SECOND, secondClassName)}>{second}</em>
        </>
    )
}

export function SectionTitle({
    children,
    second,
    id,
    className,
    as: Tag = "h2",
    reveal = true,
}: {
    /** The first (upright) line - or the whole title when there is no `second`. */
    children: ReactNode
    /** The italic second line (owner, 2026-12-10: every public section title has one). */
    second?: ReactNode
    /** The heading's id, for a Band's `labelledBy` (older callers wrap the text in a `<span id>` instead; both work). */
    id?: string
    className?: string
    as?: "h2" | "h3"
    reveal?: boolean
}) {
    return (
        <Tag
            id={id}
            data-reveal={reveal ? "1" : undefined}
            className={cn("mt-3 max-w-3xl font-serif text-[40px] leading-[1.04] text-boli-ink sm:text-[56px] sm:leading-[1.02]", className)}
            style={DISPLAY.h2}
        >
            <TwoLine first={children} second={second} />
        </Tag>
    )
}

/**
 * Kicker + two-line title + optional lead in one, left-aligned (the default) or centred (a section that leads into a
 * centred visual: a frame, a bento, a single card). `id` goes on the heading - pass the same value to Band's
 * `labelledBy`.
 */
export function SectionHead({
    kicker,
    title,
    second,
    lead,
    id,
    align = "left",
    className,
    titleClassName,
}: {
    kicker?: ReactNode
    title: ReactNode
    second?: ReactNode
    lead?: ReactNode
    id?: string
    align?: "left" | "center"
    className?: string
    titleClassName?: string
}) {
    const center = align === "center"
    return (
        <div className={cn("min-w-0", center && "flex flex-col items-center text-center", className)}>
            {kicker ? <Kicker>{kicker}</Kicker> : null}
            <SectionTitle id={id} second={second} className={cn(center && "mx-auto", titleClassName)}>
                {title}
            </SectionTitle>
            {lead ? <Lead className={cn(center && "mx-auto")}>{lead}</Lead> : null}
        </div>
    )
}

export function Lead({ children, className, reveal = true }: { children: ReactNode; className?: string; reveal?: boolean }) {
    return (
        <p data-reveal={reveal ? "2" : undefined} className={cn("mt-5 max-w-2xl font-sans text-[15px] leading-7 text-boli-text", className)}>
            {children}
        </p>
    )
}

/** The stagger value for the n-th card in a row (0-5), for `data-reveal` on cards and list items. */
export function revealStep(i: number): string {
    return String(Math.min(5, Math.max(0, i)))
}

/** A full-width band with the page's column inside. `tone` alternates the warm ground and white, as in WF1. */
export function Band({
    id,
    tone = "ground",
    className,
    innerClassName,
    children,
    labelledBy,
}: {
    id?: string
    tone?: "ground" | "white"
    className?: string
    innerClassName?: string
    children: ReactNode
    labelledBy?: string
}) {
    return (
        <section id={id} aria-labelledby={labelledBy} className={cn("scroll-mt-20 border-t border-boli-line", tone === "white" ? "bg-white" : "bg-boli-ground", className)}>
            <div className={cn("mx-auto w-full max-w-6xl px-4 py-20 sm:px-6 sm:py-28 lg:px-10 lg:py-32", innerClassName)}>{children}</div>
        </section>
    )
}
