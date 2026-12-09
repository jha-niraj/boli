"use client"

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from "react"
import { usePathname } from "next/navigation"
import { AnimatePresence, motion, useReducedMotion, type Transition } from "framer-motion"
import { ChevronDown } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { cn } from "@repo/ui/lib/utils"
import { BoliLogo } from "@repo/brand/boli-logo"
import { PillButton } from "@repo/brand/pill-button"
import { ROUTES } from "@/lib/routes"
import { SIGNIN_URL, SIGNUP_URL } from "@/lib/app-links"

export type MegaMenuEntry = { id: string; label: string; panel: ReactNode }

/** The closed notch's height (the bar). The header around it stays h-16, so the heroes' -mt-16 still lines up. */
export const NOTCH_H = 52
/** The notch's look, shared with the phone notch: white, 18px bottom corners, a soft shadow and no hairline. */
export const NOTCH_SURFACE = "rounded-b-[18px] bg-white shadow-[0_14px_36px_-16px_rgba(20,20,20,0.32),0_3px_8px_-4px_rgba(20,20,20,0.08)]"
/** The grow / shrink of the island: a short spring with a little give, like the iPhone Dynamic Island. */
export const NOTCH_SPRING: Transition = { type: "spring", bounce: 0.14, duration: 0.42 }
export const INSTANT: Transition = { duration: 0 }
const FADE: Transition = { duration: 0.16, ease: "easeOut" }

const OPEN_DELAY = 90 // hover intent before the first menu opens
const CLOSE_DELAY = 180 // grace after the pointer leaves the notch and the panel
const CLICK_AFTER_HOVER = 450 // a click this soon after a hover-open keeps it open (no open-then-close flicker)
const MAX_PANEL_W = 1100
const SIDE_ROOM = 40 // 2 x 18px ears + a 2px margin, so the open notch never runs past the screen

const FOCUSABLE = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])'
function focusables(el: Element | null | undefined): HTMLElement[] {
    return el ? Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)) : []
}

/** The layout viewport (without the scrollbar) and the window height; 0 before mount, so the server render is "closed". */
export function useViewportSize() {
    const [size, setSize] = useState({ w: 0, h: 0 })
    useEffect(() => {
        const read = () => setSize({ w: document.documentElement.clientWidth, h: window.innerHeight })
        read()
        window.addEventListener("resize", read)
        return () => window.removeEventListener("resize", read)
    }, [])
    return size
}

/** The concave corner that joins the notch to the top edge: a quarter circle cut out of an 18px square. */
export function Ear({ side }: { side: "left" | "right" }) {
    return (
        <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            aria-hidden
            className={cn("pointer-events-none absolute top-0 fill-white", side === "left" ? "-left-[18px]" : "-right-[18px] -scale-x-100")}
        >
            <path d="M18 0H0C9.94 0 18 8.06 18 18V0Z" />
        </svg>
    )
}

/**
 * The desktop notch (md and up; plan/web/site/site-redesign-hearagent.md task 1): a white bar hung from the top edge,
 * the logo, four menu triggers, then Log in and Sign up free. Opening a menu GROWS THE NOTCH ITSELF downward and wider
 * into the mega panel - one surface, the same ears and 18px corners - instead of hanging a second card under it.
 *
 * How the morph works: the root is one motion.div whose width and height are animated with a spring. Closed it is
 * `width: auto` (the bar's own width) x 52px; open it is min(1100px, viewport - 40px) x (52px + the open panel's
 * measured height). The panels sit in an absolutely positioned area already at the open width, so they lay out at
 * their final size and only get revealed; a ResizeObserver keeps the measured height current. Switching menus
 * cross-fades the panels (AnimatePresence popLayout: the old one leaves the flow, so the height eases straight to the
 * new panel's) while the surface never closes. The bar stays centred at its own width, so the triggers never move
 * under the pointer. Under prefers-reduced-motion every change is instant.
 *
 * Opening: hover a trigger (90ms intent; once open, hovering another switches at once), click it, or Enter / Space /
 * ArrowDown on it (focus then moves to the panel's first link). Arrow Left / Right move between triggers. Closing:
 * Escape (focus returns to the trigger), the pointer leaving the notch and panel for 180ms, a click outside, focus
 * leaving, a link chosen, a route change. Tab from the panel's last link goes on to the next trigger (or Log in);
 * Shift+Tab from its first link goes back to its trigger. Nothing locks the page scroll.
 *
 * The panels arrive rendered on the server (site-nav.tsx), art included, so no pixel art ships as client code.
 */
export function MegaMenu({ menus }: { menus: readonly MegaMenuEntry[] }) {
    const reduce = useReducedMotion()
    const pathname = usePathname()
    const uid = useId()
    const panelId = `${uid}-panel`
    const triggerId = (id: string) => `${uid}-trigger-${id}`

    const [active, setActive] = useState<string | null>(null)
    const [shown, setShown] = useState<string | null>(null) // the last opened panel, kept while the notch shrinks
    const [panelH, setPanelH] = useState(0)
    const { w: vw } = useViewportSize()

    const rootRef = useRef<HTMLDivElement>(null)
    const panelRef = useRef<HTMLDivElement>(null)
    const actionsRef = useRef<HTMLDivElement>(null)
    const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({})
    const activeRef = useRef<string | null>(null)
    const openTimer = useRef<number | undefined>(undefined)
    const closeTimer = useRef<number | undefined>(undefined)
    const hoverOpenedAt = useRef(0)
    const focusPanelOnOpen = useRef(false)

    const clearTimers = useCallback(() => {
        window.clearTimeout(openTimer.current)
        window.clearTimeout(closeTimer.current)
    }, [])

    const open = useCallback(
        (id: string) => {
            clearTimers()
            activeRef.current = id
            setActive(id)
            setShown(id)
        },
        [clearTimers],
    )

    const close = useCallback(
        (returnFocus = false) => {
            clearTimers()
            const was = activeRef.current
            activeRef.current = null
            setActive(null)
            if (returnFocus && was) triggerRefs.current[was]?.focus()
        },
        [clearTimers],
    )

    // A route change closes (also covers links that keep the page, like /#pricing, via closeOnLink below).
    useEffect(() => close(), [pathname, close])
    useEffect(() => clearTimers, [clearTimers])

    // While open: Escape closes and returns focus to the trigger; a press outside the notch closes.
    useEffect(() => {
        if (!active) return
        const onKey = (e: globalThis.KeyboardEvent) => {
            if (e.key !== "Escape") return
            const inside = !!rootRef.current?.contains(document.activeElement)
            close(inside)
        }
        const onDown = (e: globalThis.PointerEvent) => {
            if (!rootRef.current?.contains(e.target as Node)) close()
        }
        document.addEventListener("keydown", onKey)
        document.addEventListener("pointerdown", onDown)
        return () => {
            document.removeEventListener("keydown", onKey)
            document.removeEventListener("pointerdown", onDown)
        }
    }, [active, close])

    // Measure the open panel: at once when it changes, then whenever it resizes (fonts, the viewport).
    useLayoutEffect(() => {
        if (panelRef.current) setPanelH(panelRef.current.offsetHeight)
    }, [shown, vw])
    useEffect(() => {
        const el = panelRef.current
        if (!el) return
        const ro = new ResizeObserver(() => setPanelH(el.offsetHeight))
        ro.observe(el)
        return () => ro.disconnect()
    }, [])

    // Keyboard open: move focus to the panel's first link once it is rendered and no longer inert.
    useEffect(() => {
        if (!active || !focusPanelOnOpen.current) return
        focusPanelOnOpen.current = false
        const raf = requestAnimationFrame(() => focusables(panelRef.current?.querySelector(`[data-panel="${active}"]`))[0]?.focus())
        return () => cancelAnimationFrame(raf)
    }, [active])

    const onTriggerPointerEnter = (id: string) => (e: PointerEvent) => {
        if (e.pointerType !== "mouse") return
        window.clearTimeout(closeTimer.current)
        if (activeRef.current) {
            if (activeRef.current !== id) open(id)
            return
        }
        window.clearTimeout(openTimer.current)
        openTimer.current = window.setTimeout(() => {
            hoverOpenedAt.current = Date.now()
            open(id)
        }, OPEN_DELAY)
    }

    const onTriggerClick = (id: string) => () => {
        if (activeRef.current === id && Date.now() - hoverOpenedAt.current > CLICK_AFTER_HOVER) close()
        else open(id)
    }

    const ids = menus.map((m) => m.id)
    const onTriggerKeyDown = (id: string) => (e: KeyboardEvent) => {
        const i = ids.indexOf(id)
        if (e.key === "Enter" || e.key === " " || e.key === "ArrowDown") {
            e.preventDefault()
            focusPanelOnOpen.current = true
            if (activeRef.current === id) {
                focusPanelOnOpen.current = false
                focusables(panelRef.current?.querySelector(`[data-panel="${id}"]`))[0]?.focus()
            } else open(id)
        } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
            e.preventDefault()
            const next = ids[(i + (e.key === "ArrowRight" ? 1 : -1) + ids.length) % ids.length]
            if (next) triggerRefs.current[next]?.focus()
        }
    }

    // Focus moving across the triggers while a menu is open follows along; focus leaving the notch closes it.
    const onTriggerFocus = (id: string) => () => {
        if (activeRef.current && activeRef.current !== id) open(id)
    }
    const onRootBlur = (e: FocusEvent) => {
        const to = e.relatedTarget as Node | null
        if (to && !rootRef.current?.contains(to)) close()
    }

    const onPanelKeyDown = (e: KeyboardEvent) => {
        const id = activeRef.current
        if (!id) return
        const items = focusables(panelRef.current?.querySelector(`[data-panel="${id}"]`))
        if (!items.length) return
        const at = items.indexOf(document.activeElement as HTMLElement)
        if (e.key === "ArrowDown" || e.key === "ArrowUp") {
            e.preventDefault()
            if (e.key === "ArrowUp" && at <= 0) triggerRefs.current[id]?.focus()
            else items[Math.min(items.length - 1, at + (e.key === "ArrowDown" ? 1 : -1))]?.focus()
            return
        }
        if (e.key !== "Tab") return
        if (e.shiftKey && at === 0) {
            e.preventDefault()
            triggerRefs.current[id]?.focus()
        } else if (!e.shiftKey && at === items.length - 1) {
            e.preventDefault()
            const next = ids[ids.indexOf(id) + 1]
            close()
            if (next) triggerRefs.current[next]?.focus()
            else focusables(actionsRef.current).find((el) => el.offsetParent !== null)?.focus()
        }
    }

    const closeOnLink = (e: MouseEvent<HTMLElement>) => {
        if ((e.target as Element).closest("a")) close()
    }

    const isOpen = active !== null
    const openW = vw ? Math.min(MAX_PANEL_W, vw - SIDE_ROOM) : MAX_PANEL_W
    const shownMenu = menus.find((m) => m.id === shown) ?? null
    const morph = reduce ? INSTANT : NOTCH_SPRING
    const fade = reduce ? INSTANT : FADE

    return (
        <motion.div
            ref={rootRef}
            className="pointer-events-auto relative hidden md:block"
            initial={false}
            animate={{ width: isOpen ? openW : "auto", height: isOpen ? NOTCH_H + panelH : NOTCH_H }}
            transition={morph}
            onPointerEnter={() => window.clearTimeout(closeTimer.current)}
            onPointerLeave={(e) => {
                if (e.pointerType !== "mouse") return
                window.clearTimeout(openTimer.current)
                if (activeRef.current) closeTimer.current = window.setTimeout(() => close(), CLOSE_DELAY)
            }}
            onBlur={onRootBlur}
        >
            <Ear side="left" />
            <Ear side="right" />
            <div className={cn("relative h-full overflow-hidden", NOTCH_SURFACE)}>
                <nav aria-label="Main" className="mx-auto flex h-[52px] w-max items-center gap-3 px-4 lg:gap-4 lg:px-5">
                    <AppLink href={ROUTES.landing} aria-label="Boli home" className="mr-1 cursor-pointer rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-boli-sky/40">
                        <BoliLogo size={21} />
                    </AppLink>
                    <ul className="flex items-center gap-0.5">
                        {menus.map((m) => {
                            const on = active === m.id
                            return (
                                <li key={m.id}>
                                    <Button
                                        ref={(el) => {
                                            triggerRefs.current[m.id] = el
                                        }}
                                        type="button"
                                        variant="ghost"
                                        id={triggerId(m.id)}
                                        aria-expanded={on}
                                        aria-controls={panelId}
                                        data-open={on ? "true" : undefined}
                                        onPointerEnter={onTriggerPointerEnter(m.id)}
                                        onPointerLeave={() => window.clearTimeout(openTimer.current)}
                                        onClick={onTriggerClick(m.id)}
                                        onKeyDown={onTriggerKeyDown(m.id)}
                                        onFocus={onTriggerFocus(m.id)}
                                        className="group h-8 gap-1 rounded-full px-2.5 text-sm font-normal text-boli-text ring-offset-0 hover:bg-boli-ink/[0.05] hover:text-boli-ink focus-visible:ring-2 focus-visible:ring-boli-sky/40 focus-visible:ring-offset-0 data-[open=true]:bg-boli-ink/[0.05] data-[open=true]:text-boli-ink lg:px-3"
                                    >
                                        {m.label}
                                        <ChevronDown
                                            aria-hidden
                                            strokeWidth={1.75}
                                            className="size-3.5 text-boli-muted transition-transform duration-200 group-data-[open=true]:rotate-180 motion-reduce:transition-none"
                                        />
                                    </Button>
                                </li>
                            )
                        })}
                    </ul>
                    <div ref={actionsRef} className="flex items-center gap-1.5">
                        <span aria-hidden className="mr-1 hidden h-5 w-px bg-boli-line lg:block" />
                        <PillButton asChild variant="ghost" size="sm" className="hidden lg:inline-flex">
                            <a href={SIGNIN_URL}>Log in</a>
                        </PillButton>
                        <PillButton asChild size="sm" className="px-4">
                            <a href={SIGNUP_URL}>Sign up free</a>
                        </PillButton>
                    </div>
                </nav>
                <motion.div
                    ref={panelRef}
                    id={panelId}
                    role="region"
                    aria-labelledby={shownMenu ? triggerId(shownMenu.id) : undefined}
                    inert={!isOpen}
                    onKeyDown={onPanelKeyDown}
                    onClick={closeOnLink}
                    className="absolute left-1/2 top-[52px] -translate-x-1/2"
                    style={{ width: openW }}
                    initial={false}
                    animate={{ opacity: isOpen ? 1 : 0 }}
                    transition={fade}
                >
                    <AnimatePresence mode="popLayout" initial={false}>
                        {shownMenu ? (
                            <motion.div key={shownMenu.id} data-panel={shownMenu.id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={fade}>
                                {shownMenu.panel}
                            </motion.div>
                        ) : null}
                    </AnimatePresence>
                </motion.div>
            </div>
        </motion.div>
    )
}
