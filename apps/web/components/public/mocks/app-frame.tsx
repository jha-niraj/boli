import type { ReactNode } from "react"
import { cn } from "@repo/ui/lib/utils"
import { BoliLogo } from "@repo/brand/boli-logo"
import { DISPLAY_APP_HOST } from "@/lib/app-links"

/*
 * The product in a frame (plan/web/site/site-redesign-hearagent.md, owner pick 2026-12-10): a browser window with the
 * three window dots, the app's address in a pill and, optionally, the app's own sidebar. Everything inside is a drawing
 * of the real screen made of divs and spans - never a control - so the whole frame is ONE image to a screen reader
 * (`role="img"` + `label`). The address is DISPLAY_APP_HOST (lib/app-links.ts): the product name, never localhost.
 *
 * Below sm the sidebar hides and the body keeps its padding, so a frame never pushes a 390px page sideways.
 */

/** The window dots. Decorative colours of a desktop window, not brand tokens. */
const DOTS = ["#ff5f57", "#febc2e", "#28c840"] as const

/** The frame's top bar: three dots and the address pill (`path` on the app's host). */
export function FrameBar({ path, className }: { path: string; className?: string }) {
    return (
        <div aria-hidden className={cn("flex min-w-0 items-center gap-2 border-b border-boli-line bg-white px-4 py-2.5", className)}>
            {DOTS.map((c) => (
                <span key={c} className="size-2.5 shrink-0 rounded-full" style={{ background: c }} />
            ))}
            <span className="ml-3 min-w-0 truncate rounded-full bg-boli-ground px-3 py-0.5 text-xs text-boli-muted">
                {DISPLAY_APP_HOST}
                {path}
            </span>
        </div>
    )
}

/**
 * The app's sidebar as a drawing: the Boli logo, an optional small heading ("Today"), then rows; the `active` row sits
 * on a white chip. Pass it to AppFrame's `sidebar`.
 */
export function FrameSidebar({ items, active, heading }: { items: readonly string[]; active?: string; heading?: string }) {
    return (
        <div className="grid min-w-0 content-start gap-1 p-3">
            <BoliLogo size={18} />
            {heading ? <span className="mt-3 text-xs text-boli-muted">{heading}</span> : <span className="mt-3" />}
            {items.map((t) => (
                <span
                    key={t}
                    className={cn("truncate rounded-lg px-2 py-1.5 text-[13px]", t === active ? "bg-white text-boli-ink ring-1 ring-boli-line" : "text-boli-text")}
                >
                    {t}
                </span>
            ))}
        </div>
    )
}

export function AppFrame({
    path,
    label,
    sidebar,
    openBottom = false,
    className,
    bodyClassName,
    children,
}: {
    /** The app path shown in the address pill: "/kura" -> "app.bolihq.com/kura". */
    path: string
    /** What the drawing shows, for screen readers ("Kura answering a question in Romanized Nepali"). */
    label: string
    /** The app's sidebar (usually a FrameSidebar); shown from sm up. */
    sidebar?: ReactNode
    /** The frame runs off the bottom of its band: no bottom border, only the top corners rounded. */
    openBottom?: boolean
    className?: string
    /** Classes for the screen area (padding, min height). */
    bodyClassName?: string
    children: ReactNode
}) {
    return (
        <div
            role="img"
            aria-label={label}
            className={cn(
                "w-full min-w-0 overflow-hidden border border-boli-ink/10 bg-white font-sans shadow-[0_30px_60px_-30px_rgba(20,40,70,0.4)]",
                openBottom ? "rounded-t-[22px] border-b-0" : "rounded-[22px]",
                className,
            )}
        >
            <FrameBar path={path} />
            <div className={cn("grid min-w-0", sidebar ? "sm:grid-cols-[188px_minmax(0,1fr)]" : undefined)}>
                {sidebar ? <div className="hidden min-w-0 border-r border-boli-line bg-boli-ground/60 sm:block">{sidebar}</div> : null}
                <div className={cn("min-w-0 p-4 sm:p-6", bodyClassName)}>{children}</div>
            </div>
        </div>
    )
}

/** A screen's own title and one line inside a frame (the app's Page header, drawn). */
export function ScreenTitle({ title, line }: { title: string; line: string }) {
    return (
        <div className="mb-4 min-w-0">
            <p className="truncate text-xl font-semibold text-boli-ink">{title}</p>
            <p className="truncate text-xs text-boli-muted">{line}</p>
        </div>
    )
}
