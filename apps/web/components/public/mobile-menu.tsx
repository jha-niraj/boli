"use client"

import { useEffect, useId, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion } from "framer-motion"
import { ArrowRight, Menu, X } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@repo/ui/components/ui/accordion"
import { Button } from "@repo/ui/components/ui/button"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { cn } from "@repo/ui/lib/utils"
import { BoliLogo } from "@repo/brand/boli-logo"
import { PillButton } from "@repo/brand/pill-button"
import { QuietBadge } from "@repo/brand/quiet-badge"
import { ROUTES } from "@/lib/routes"
import { SIGNIN_URL, SIGNUP_URL } from "@/lib/app-links"
import { SiteLink } from "@/components/site-link"
import { NAV_GROUPS, navBadgeTone } from "./links"
import { Ear, INSTANT, NOTCH_H, NOTCH_SPRING, NOTCH_SURFACE, useViewportSize } from "./mega-menu"

const SIDE_ROOM = 36 // the two 18px ears reach exactly to the screen edges
const BOTTOM_STRIP = 84 // the dimmed page left showing under the sheet; tapping it closes
const MD = 768

/**
 * The phone notch (below md; plan/web/site/site-redesign-hearagent.md task 1): the logo, Sign up free and a round menu
 * button. The button grows the notch itself into a sheet - the same white surface, ears and 18px bottom corners - that
 * fills the width and stops 84px short of the bottom, leaving a strip of the dimmed page; tapping it, the close button
 * or Escape closes. Inside: the four groups as accordions (icon, label, subtitle, badge), then Log in and Sign up free.
 * The page behind does not scroll while it is open; the sheet's list scrolls in its own ScrollArea. A route change
 * closes it, and so does growing the window past md. Instant under prefers-reduced-motion.
 */
export function MobileMenu() {
    const reduce = useReducedMotion()
    const pathname = usePathname()
    const sheetId = useId()
    const [open, setOpen] = useState(false)
    const { w, h } = useViewportSize()
    const buttonRef = useRef<HTMLButtonElement>(null)

    useEffect(() => setOpen(false), [pathname])
    useEffect(() => {
        if (open && w >= MD) setOpen(false)
    }, [open, w])

    // Lock the page behind (the sheet's own list still scrolls) and close on Escape, focus back on the menu button.
    useEffect(() => {
        if (!open) return
        const html = document.documentElement
        const prevHtml = html.style.overflow
        const prevBody = document.body.style.overflow
        html.style.overflow = "hidden"
        document.body.style.overflow = "hidden"
        const onKey = (e: KeyboardEvent) => {
            if (e.key !== "Escape") return
            setOpen(false)
            buttonRef.current?.focus()
        }
        document.addEventListener("keydown", onKey)
        return () => {
            html.style.overflow = prevHtml
            document.body.style.overflow = prevBody
            document.removeEventListener("keydown", onKey)
        }
    }, [open])

    const morph = reduce ? INSTANT : NOTCH_SPRING
    const fade = reduce ? INSTANT : { duration: 0.18, ease: "easeOut" as const }
    const close = () => setOpen(false)

    return (
        <div className="md:hidden">
            <AnimatePresence>
                {open ? (
                    <motion.div
                        key="scrim"
                        aria-hidden
                        onClick={close}
                        className="pointer-events-auto fixed inset-0 cursor-pointer bg-boli-ink/30"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        transition={fade}
                    />
                ) : null}
            </AnimatePresence>
            <motion.div
                className="pointer-events-auto relative z-10"
                initial={false}
                animate={{ width: open ? Math.max(0, w - SIDE_ROOM) : "auto", height: open ? Math.max(320, h - BOTTOM_STRIP) : NOTCH_H }}
                transition={morph}
            >
                <Ear side="left" />
                <Ear side="right" />
                <div className={cn("flex h-full flex-col overflow-hidden", NOTCH_SURFACE)}>
                    <div className="flex h-[52px] shrink-0 items-center justify-between gap-4 pl-4 pr-2">
                        <AppLink href={ROUTES.landing} aria-label="Boli home" className="cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-boli-sky/40">
                            <BoliLogo size={20} />
                        </AppLink>
                        <div className="flex items-center gap-1.5">
                            {open ? null : (
                                <PillButton asChild size="sm">
                                    <a href={SIGNUP_URL}>Sign up free</a>
                                </PillButton>
                            )}
                            <Button
                                ref={buttonRef}
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-expanded={open}
                                aria-controls={sheetId}
                                aria-label={open ? "Close menu" : "Open menu"}
                                onClick={() => setOpen((o) => !o)}
                                className="size-9 rounded-full text-boli-ink ring-offset-0 hover:bg-boli-ink/[0.05] focus-visible:ring-2 focus-visible:ring-boli-sky/40 focus-visible:ring-offset-0"
                            >
                                {open ? <X className="size-5" strokeWidth={1.75} /> : <Menu className="size-5" strokeWidth={1.75} />}
                            </Button>
                        </div>
                    </div>
                    <AnimatePresence initial={false}>
                        {open ? (
                            <motion.div
                                key="sheet"
                                id={sheetId}
                                className="flex min-h-0 flex-1 flex-col"
                                initial={{ opacity: 0 }}
                                animate={{ opacity: 1, transition: reduce ? INSTANT : { duration: 0.2, delay: 0.1 } }}
                                exit={{ opacity: 0, transition: reduce ? INSTANT : { duration: 0.1 } }}
                                onClick={(e) => {
                                    if ((e.target as Element).closest("a")) close()
                                }}
                            >
                                <ScrollArea orientation="vertical" className="min-h-0 flex-1">
                                    <nav aria-label="Main" className="px-3 pb-3">
                                        <Accordion type="single" collapsible>
                                            {NAV_GROUPS.map((g) => (
                                                <AccordionItem key={g.id} value={g.id} className="rounded-none border-b border-boli-line bg-transparent last:border-b-0">
                                                    <AccordionTrigger className="cursor-pointer rounded-xl px-2 py-3.5 text-base font-[450] text-boli-ink outline-none focus-visible:ring-2 focus-visible:ring-boli-sky/40">
                                                        {g.label}
                                                    </AccordionTrigger>
                                                    <AccordionContent className="pb-3 text-boli-ink">
                                                        <ul className="grid gap-0.5">
                                                            {g.items.map((it) => {
                                                                const Icon = it.icon
                                                                const row = (
                                                                    <>
                                                                        <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-xl bg-boli-ground text-boli-ink ring-1 ring-boli-line">
                                                                            <Icon className="size-[18px]" strokeWidth={1.6} aria-hidden />
                                                                        </span>
                                                                        <span className="min-w-0">
                                                                            <span className="flex flex-wrap items-center gap-2 text-[15px] font-[450] text-boli-ink">
                                                                                {it.label}
                                                                                {it.badge ? (
                                                                                    <QuietBadge tone={navBadgeTone(it.badge)} className="h-5 px-2">
                                                                                        {it.badge}
                                                                                    </QuietBadge>
                                                                                ) : null}
                                                                            </span>
                                                                            <span className="mt-0.5 block text-[13px] leading-5 text-boli-muted">{it.subtitle}</span>
                                                                        </span>
                                                                    </>
                                                                )
                                                                const cls = "flex items-start gap-3 rounded-2xl p-2.5"
                                                                return (
                                                                    <li key={it.label} className="min-w-0">
                                                                        {it.href ? (
                                                                            <SiteLink href={it.href} className={cn(cls, "cursor-pointer outline-none transition-colors hover:bg-boli-ground focus-visible:ring-2 focus-visible:ring-boli-sky/40")}>
                                                                                {row}
                                                                            </SiteLink>
                                                                        ) : (
                                                                            <div className={cn(cls, "opacity-70")}>{row}</div>
                                                                        )}
                                                                    </li>
                                                                )
                                                            })}
                                                        </ul>
                                                        {g.more ? (
                                                            <SiteLink
                                                                href={g.more.href}
                                                                className="ml-1 mt-1 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1.5 text-sm font-[450] text-boli-ink underline decoration-boli-sky-ink/50 decoration-1 underline-offset-4 outline-none hover:bg-boli-ground focus-visible:ring-2 focus-visible:ring-boli-sky/40"
                                                            >
                                                                {g.more.label}
                                                                <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                                                            </SiteLink>
                                                        ) : null}
                                                    </AccordionContent>
                                                </AccordionItem>
                                            ))}
                                        </Accordion>
                                    </nav>
                                </ScrollArea>
                                <div className="grid shrink-0 grid-cols-2 gap-2 border-t border-boli-line px-3 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                                    <PillButton asChild variant="secondary" size="lg" className="w-full">
                                        <a href={SIGNIN_URL}>Log in</a>
                                    </PillButton>
                                    <PillButton asChild size="lg" className="w-full">
                                        <a href={SIGNUP_URL}>Sign up free</a>
                                    </PillButton>
                                </div>
                            </motion.div>
                        ) : null}
                    </AnimatePresence>
                </div>
            </motion.div>
        </div>
    )
}
