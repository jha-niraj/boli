import type { ReactNode } from "react"
import { cn } from "@repo/ui/lib/utils"

/**
 * One cell of a bento of real-UI pieces (owner pick, 2026-12-10): a small drawing of the product centred on top, then a
 * short title and one line. `tone="dark"` for the one card that shows data on near-black. Put cards in a
 * `grid gap-3 md:grid-cols-6` and give each a `md:col-span-*`; below md they stack to one column.
 */
export function BentoCard({
    title,
    line,
    tone = "light",
    as: Title = "h3",
    reveal,
    className,
    children,
}: {
    title: ReactNode
    line: ReactNode
    tone?: "light" | "dark"
    /** The title's element: an h3 under a section's h2 (default), or a p where a heading would skip a level. */
    as?: "h3" | "p"
    /** `data-reveal` stagger (0-5), see revealStep in section.tsx. */
    reveal?: string
    className?: string
    /** The drawing (spans and divs, no controls). */
    children: ReactNode
}) {
    const dark = tone === "dark"
    return (
        <div
            data-reveal={reveal}
            className={cn("flex min-w-0 flex-col rounded-[22px] p-5 ring-1", dark ? "bg-neutral-800 ring-black/10" : "bg-boli-sand ring-boli-ink/[0.05]", className)}
        >
            <div aria-hidden className="flex min-h-[170px] min-w-0 flex-1 flex-col items-center justify-center py-3">
                {children}
            </div>
            <Title className={cn("mt-4 text-[15px] font-semibold", dark ? "text-white" : "text-boli-ink")}>{title}</Title>
            <p className={cn("mt-1 text-sm leading-6", dark ? "text-white/70" : "text-boli-text")}>{line}</p>
        </div>
    )
}
