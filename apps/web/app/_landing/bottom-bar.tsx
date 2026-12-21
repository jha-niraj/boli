"use client"

import { useEffect, useState } from "react"
import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { cn } from "@repo/ui/lib/utils"
import { BoliMark } from "@repo/brand/boli-mark"
import { ROUTES } from "@/lib/routes"

/*
 * The bar that stays (learned from Dailo Krishi's order bar): once the hero has scrolled away, one line and one action
 * sit at the bottom of the screen the whole way down. It hides again near the closing section, which has the same
 * action, so the two never show together.
 */
export function BottomBar() {
    const [shown, setShown] = useState(false)
    useEffect(() => {
        const on = () => {
            const close = document.getElementById("close-title")
            const nearClose = close ? close.getBoundingClientRect().top < window.innerHeight : false
            setShown(window.scrollY > window.innerHeight * 0.9 && !nearClose)
        }
        on()
        window.addEventListener("scroll", on, { passive: true })
        return () => window.removeEventListener("scroll", on)
    }, [])
    return (
        <div
            aria-hidden={!shown}
            className={cn(
                "fixed inset-x-0 bottom-4 z-40 flex justify-center px-3 transition-[opacity,transform] duration-300 ease-out",
                shown ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0",
            )}
        >
            <div className="flex min-w-0 max-w-full items-center gap-3 rounded-full bg-white p-1.5 pl-4 shadow-[0_12px_40px_-12px_rgba(14,42,71,0.4)] ring-1 ring-black/5">
                <BoliMark className="size-5 shrink-0" />
                <span className="hidden min-w-0 truncate text-sm text-boli-text sm:block">Taking on our first businesses in Nepal</span>
                <AppLink
                    tabIndex={shown ? 0 : -1}
                    href={ROUTES.contactAbout("Enterprise")}
                    className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-boli-ink px-4 text-sm text-white"
                >
                    Tell us one job <ArrowRight aria-hidden strokeWidth={1.75} className="size-4" />
                </AppLink>
            </div>
        </div>
    )
}
