"use client"

import * as React from "react"
import { Phone } from "lucide-react"
import type { JawafCallSource } from "@repo/boli/jawaf"
import { Button } from "@repo/ui/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { cn } from "@repo/ui/lib/utils"
import { CallStage } from "@/components/jawaf/call/call-stage"
import type { JawafPublicBot } from "@/types/jawaf-public"
import { ACCENT_BUTTON } from "./contact-card"

/**
 * "Call us" on /j/<slug> and in the website bubble (plan/main/jawaf/jawaf-voice.md task 11): shown only when the bot
 * has Voice on. The call stage (components/jawaf/call, visitor mode) opens in a right sheet - on a phone it leaves the
 * sheet's strip. The press on "Call us" is the user gesture the browser wants for sound, so the call starts at once.
 * `/j/<slug>?call=1` opens the sheet on arrival with a big "Start the call" button instead (no gesture yet).
 *
 * While the phone is in use the sheet will not close from an outside press or Esc; afterwards it closes like any
 * sheet, the stage is dropped after the slide-out, and `?call=1` leaves the address so a refresh does not reopen it.
 * Nothing here reaches the dashboard: no session, no rail, no links into the app.
 */

export interface PublicCallTarget {
    botId: string
    source: Extract<JawafCallSource, "public" | "widget">
    /** `?call=1`: open on arrival, waiting for a tap. */
    askFirst?: boolean
}

function dropCallParam() {
    try {
        const url = new URL(window.location.href)
        if (!url.searchParams.has("call")) return
        url.searchParams.delete("call")
        window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`)
    } catch { /* the address keeps ?call=1; harmless */ }
}

export function CallUs({ bot, target }: { bot: JawafPublicBot; target: PublicCallTarget }) {
    const askFirst = !!target.askFirst
    const [open, setOpen] = React.useState(askFirst)
    const [phase, setPhase] = React.useState<"intro" | "call" | null>(askFirst ? "intro" : null)
    const [round, setRound] = React.useState(0)
    const [inCall, setInCall] = React.useState(false)

    const start = () => {
        setPhase("call")
        setRound((r) => r + 1)
    }
    const openCall = () => {
        if (open) return
        start()
        setOpen(true)
    }
    const close = React.useCallback(() => setOpen(false), [])
    // The business's colour for the big button: the sheet is portalled outside the page root that sets these.
    const accentVars = { "--jawaf-accent": bot.accent, "--jawaf-accent-ink": bot.accentInk } as React.CSSProperties

    return (
        <>
            <div className="flex min-w-0 items-center gap-2 px-1 pb-2">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={openCall}
                    data-sheet-keep-open
                    aria-haspopup="dialog"
                    className="shrink-0 cursor-pointer gap-1.5 border-neutral-200 bg-white text-neutral-900 hover:bg-white dark:border-neutral-700 dark:bg-neutral-900 dark:text-neutral-100"
                >
                    <Phone aria-hidden className="size-3.5" /> Call us
                </Button>
                <p className="min-w-0 truncate text-xs text-neutral-600 dark:text-neutral-400">Talk to {bot.name} now, in Nepali or English</p>
            </div>

            <Sheet
                open={open}
                onOpenChange={(next) => { if (next || !inCall) setOpen(next) }}
                onExitComplete={() => { setPhase(null); setInCall(false); dropCallParam() }}
            >
                <SheetContent
                    side="right"
                    guardOutside={inCall}
                    resizable={false}
                    style={accentVars}
                    className="flex w-full flex-col gap-0 bg-boli-ground p-0 sm:max-w-md dark:bg-[#121314]"
                >
                    <SheetHeader className="px-6 pb-2 pt-6 pr-12 text-left">
                        <SheetTitle>Call {bot.name}</SheetTitle>
                        <SheetDescription>Speak in Nepali, English or both. The microphone is on only during the call.</SheetDescription>
                    </SheetHeader>
                    {phase === "intro" ? (
                        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
                            <span className="grid size-20 place-items-center rounded-full bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300 [&_svg]:size-7">
                                <Phone aria-hidden />
                            </span>
                            <p className="mt-1 max-w-full truncate font-serif text-2xl text-neutral-900 dark:text-white">{bot.name}</p>
                            <p className="max-w-xs text-pretty text-sm leading-6 text-neutral-600 dark:text-neutral-400">
                                Talk to {bot.name} now, the way you would on the phone. Your browser will ask for the microphone; it is used only during the call.
                            </p>
                            <Button type="button" onClick={start} className={cn("mt-3 h-12 cursor-pointer gap-2 px-8 text-base", ACCENT_BUTTON)}>
                                <Phone aria-hidden className="size-4" /> Start the call
                            </Button>
                        </div>
                    ) : phase === "call" ? (
                        <CallStage
                            key={round}
                            botId={target.botId}
                            businessName={bot.name}
                            source={target.source}
                            mode="visitor"
                            onClose={close}
                            onInCallChange={setInCall}
                        />
                    ) : null}
                </SheetContent>
            </Sheet>
        </>
    )
}
