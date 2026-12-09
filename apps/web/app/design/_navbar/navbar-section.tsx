"use client"

import * as React from "react"
import { ChevronDown } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { BoliLogo } from "@repo/brand/boli-logo"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"

/*
 * The Navbar tab: four takes on the public header, each in a small browser you can scroll INSIDE, so the scroll
 * behaviour is real. Mock-ups only (spans, not links) - the live header is components/public/site-nav.tsx.
 * Started from hearagent.app's "notch" nav (owner, 2026-12-09): a black bar hung from the top edge, 18px bottom
 * corners and two concave "ears", which fits a product that lives in the MacBook notch. Boli's versions keep its own
 * light ground and pill language.
 */

type Variant = "today" | "pillOnScroll" | "pill" | "notch"

const OPTIONS: { id: Variant; title: string; note: string }[] = [
    { id: "today", title: "Today", note: "Full width, frosted white, a hairline under it. Calm, but it never changes." },
    { id: "pillOnScroll", title: "A - Floating pill once you scroll (recommended)", note: "At the top it is today's bar. Scroll and it lifts into a centred white island, rounded-full, soft shadow, 12px from the top. The hero keeps its edge-to-edge calm; the page gets the compact nav." },
    { id: "pill", title: "B - Always a floating pill", note: "The island from the first frame. Simplest; the hero starts under a floating object." },
    { id: "notch", title: "C - A Boli notch", note: "Hung from the top edge like Hear Agent's, with the concave ears and 18px bottom corners, in white on the warm ground instead of black. Closest to what you liked; may read as borrowed." },
]

export function NavbarSection() {
    return (
        <div className="grid gap-12 font-sans">
            <header className="grid gap-3">
                <p className="text-xs text-boli-muted">Navbar - 4 options, 9 Dec 2026</p>
                <h2 className="max-w-3xl font-serif text-[44px] leading-[1.04] tracking-[-0.03em] text-boli-ink sm:text-[56px]">How the header could sit</h2>
                <p className="max-w-2xl text-[15px] leading-7 text-boli-text">
                    Scroll inside each window to see it move. The menus and buttons are drawings; nothing here changes the real site until one is picked.
                </p>
            </header>
            {OPTIONS.map((o) => (
                <section key={o.id} className="grid gap-3">
                    <div className="grid gap-1">
                        <h3 className="text-base font-semibold text-boli-ink">{o.title}</h3>
                        <p className="max-w-3xl text-sm text-boli-text">{o.note}</p>
                    </div>
                    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_300px]">
                        <MiniBrowser variant={o.id} />
                        <MiniBrowser variant={o.id} phone />
                    </div>
                </section>
            ))}
        </div>
    )
}

function MiniBrowser({ variant, phone }: { variant: Variant; phone?: boolean }) {
    const [scrolled, setScrolled] = React.useState(false)
    const viewportRef = React.useRef<HTMLDivElement | null>(null)
    React.useEffect(() => {
        const el = viewportRef.current
        if (!el) return
        const onScroll = () => setScrolled(el.scrollTop > 24)
        el.addEventListener("scroll", onScroll, { passive: true })
        return () => el.removeEventListener("scroll", onScroll)
    }, [])
    return (
        <div className="min-w-0 overflow-hidden rounded-[20px] border border-boli-line bg-white shadow-sm">
            <div className="flex items-center gap-2 border-b border-boli-line px-4 py-2.5">
                <span className="size-2.5 rounded-full bg-boli-line" />
                <span className="size-2.5 rounded-full bg-boli-line" />
                <span className="size-2.5 rounded-full bg-boli-line" />
                <span className="ml-3 truncate rounded-full bg-boli-ground px-3 py-0.5 text-xs text-boli-muted">boli.gurukulhq.com/models</span>
            </div>
            <ScrollArea className="relative bg-boli-ground" viewportClassName="h-[380px]" viewportRef={viewportRef}>
                <div className="relative">
                    <Nav variant={variant} scrolled={scrolled} phone={!!phone} />
                    <PageBody phone={!!phone} />
                </div>
            </ScrollArea>
        </div>
    )
}

function NavItems({ phone, compact }: { phone: boolean; compact?: boolean }) {
    return (
        <>
            <span className="flex min-w-0 items-center gap-5">
                <BoliLogo size={compact ? 19 : 21} />
                {phone ? null : (
                    <span className="hidden items-center gap-4 text-[13px] text-boli-text md:flex">
                        {["Products", "Developers", "Resources", "Company"].map((l) => (
                            <span key={l} className="inline-flex items-center gap-1">
                                {l}
                                <ChevronDown className="size-3" aria-hidden />
                            </span>
                        ))}
                    </span>
                )}
            </span>
            <span className="flex shrink-0 items-center gap-1.5">
                {phone || compact ? null : <span className="rounded-full px-3 py-1.5 text-[13px] text-boli-ink">Log in</span>}
                <span className={cn("rounded-full bg-boli-ink font-medium text-white", compact ? "px-3 py-1.5 text-xs" : "px-3.5 py-1.5 text-[13px]")}>Sign up free</span>
                {phone ? <span className="ml-1 inline-flex size-8 items-center justify-center rounded-full ring-1 ring-boli-line text-boli-ink" aria-hidden>≡</span> : null}
            </span>
        </>
    )
}

/** The bar itself, positioned sticky inside the mini browser's scroller. */
function Nav({ variant, scrolled, phone }: { variant: Variant; scrolled: boolean; phone: boolean }) {
    const island = variant === "pill" || (variant === "pillOnScroll" && scrolled)
    if (variant === "notch") {
        return (
            <div className="sticky top-0 z-10 flex justify-center">
                <div className="relative">
                    <Ear side="left" />
                    <div className={cn("flex items-center justify-between gap-4 rounded-b-[18px] bg-white shadow-[0_6px_18px_-10px_rgba(20,20,20,0.25)]", phone ? "h-12 w-[256px] px-3" : "h-12 w-[640px] max-w-[calc(100vw-120px)] px-5")}>
                        <NavItems phone={phone} compact />
                    </div>
                    <Ear side="right" />
                </div>
            </div>
        )
    }
    return (
        <div className={cn("sticky top-0 z-10 transition-[padding] duration-300", island ? "px-3 pt-3" : "")}>
            <div
                className={cn(
                    "mx-auto flex items-center justify-between gap-4 transition-all duration-300 ease-out",
                    island
                        ? cn("rounded-full bg-white/90 shadow-[0_8px_24px_-12px_rgba(20,20,20,0.28)] ring-1 ring-boli-ink/[0.06] backdrop-blur-md", phone ? "h-12 px-3" : "h-12 max-w-[680px] px-4")
                        : cn("h-14 border-b border-boli-ink/[0.06] bg-white/60 backdrop-blur-md", phone ? "px-4" : "px-6"),
                )}
            >
                <NavItems phone={phone} compact={island} />
            </div>
        </div>
    )
}

/** The concave corner that joins the notch to the top edge (a quarter circle cut out of a square). */
function Ear({ side }: { side: "left" | "right" }) {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            aria-hidden
            className={cn("absolute top-0 fill-white", side === "left" ? "-left-[18px]" : "-right-[18px] -scale-x-100")}
        >
            <path d="M18 0H0C9.94 0 18 8.06 18 18V0Z" />
        </svg>
    )
}

function PageBody({ phone }: { phone: boolean }) {
    return (
        <div className={cn("grid gap-5 pb-10", phone ? "px-4 pt-6" : "px-8 pt-10")}>
            <p className="text-xs text-boli-sky-ink">Models</p>
            <p className={cn("font-serif leading-[1.05] tracking-[-0.03em] text-boli-ink", phone ? "text-[28px]" : "text-[40px]")}>Open models, one at a time</p>
            <p className="max-w-md text-[13px] leading-6 text-boli-text">Every model Boli runs is open weights you could run yourself. We add one only when it works on how people in Nepal actually write.</p>
            <div className={cn("grid gap-3", phone ? "" : "grid-cols-3")}>
                {["boli-chat", "Kagaj - documents", "Swar - speech"].map((t) => (
                    <div key={t} className="overflow-hidden rounded-2xl border border-boli-line bg-white">
                        <div className="h-20 bg-boli-sky/30" />
                        <div className="grid gap-1.5 p-3">
                            <span className="font-serif text-base text-boli-ink">{t}</span>
                            <span className="h-2 w-4/5 rounded-full bg-boli-line" />
                            <span className="h-2 w-3/5 rounded-full bg-boli-line" />
                        </div>
                    </div>
                ))}
            </div>
            {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="grid gap-2 rounded-2xl border border-boli-line bg-white p-4">
                    <span className="h-3 w-1/3 rounded-full bg-boli-line" />
                    <span className="h-2 w-4/5 rounded-full bg-boli-line/70" />
                    <span className="h-2 w-2/3 rounded-full bg-boli-line/70" />
                </div>
            ))}
        </div>
    )
}
