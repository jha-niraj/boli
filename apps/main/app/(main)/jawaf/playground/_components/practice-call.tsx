"use client"

import * as React from "react"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { CallStage } from "@/components/jawaf/call/call-stage"
import { ROUTES } from "@/lib/navigation"

/** Settings > Voice (the tab arrives in wave 3; the link is right already). */
export const VOICE_SETTINGS_HREF = `${ROUTES.jawafSettings}?tab=voice`

const callHref = (callId: string) => `${ROUTES.jawafConversations}?call=${encodeURIComponent(callId)}`

/**
 * The Playground's Practice call (plan/main/jawaf/jawaf-voice.md task 5): the call stage in a right sheet, so the chat
 * stays beside it on a wide screen. While the phone is in use the sheet will not close from an outside press or Esc
 * (Hang up flashes instead); after the call it closes like any sheet. The stage mounts on open and is dropped after the
 * slide-out, so every open is a fresh call.
 */
export function PracticeCallSheet({ bot, open, onOpenChange }: { bot: { id: string; name: string }; open: boolean; onOpenChange: (open: boolean) => void }) {
    const [inCall, setInCall] = React.useState(false)
    const [mounted, setMounted] = React.useState(false)
    const [round, setRound] = React.useState(0)
    React.useEffect(() => {
        if (open) { setMounted(true); setRound((r) => r + 1) }
    }, [open])
    const close = React.useCallback(() => onOpenChange(false), [onOpenChange])

    return (
        <Sheet
            open={open}
            onOpenChange={(next) => { if (next || !inCall) onOpenChange(next) }}
            onExitComplete={() => { setMounted(false); setInCall(false) }}
        >
            <SheetContent side="right" guardOutside={inCall} className="flex w-full flex-col gap-0 p-0 sm:max-w-md">
                <SheetHeader className="px-6 pb-2 pt-6">
                    <SheetTitle>Practice call</SheetTitle>
                    <SheetDescription>Call {bot.name} as a customer would. It answers from your approved facts.</SheetDescription>
                </SheetHeader>
                {mounted ? (
                    <CallStage
                        key={round}
                        botId={bot.id}
                        businessName={bot.name}
                        source="practice"
                        mode="practice"
                        callHref={callHref}
                        settingsHref={VOICE_SETTINGS_HREF}
                        onClose={close}
                        onInCallChange={setInCall}
                    />
                ) : null}
            </SheetContent>
        </Sheet>
    )
}
