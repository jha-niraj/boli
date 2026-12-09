import { ArrowRight } from "lucide-react"
import { BOLI_CHAT, KURA } from "@repo/boli"
import { AppFrame } from "@/components/public/mocks/app-frame"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"

/*
 * boli-chat answering in Romanized Nepali, drawn as Kura in an app frame (owner, 2026-12-10: "a chat frame showing
 * boli-chat answering in Romanized Nepali"). The model chip names which model answered. A drawing (role="img" on the
 * frame), never controls. The turns are illustrative, the same ones /kura shows.
 */

export type Turn = { q: string; a: string }

/** Illustrative turns in Romanized Nepali and the mix (from /kura's exchanges). */
export const ROMANIZED_TURNS: readonly Turn[] = [
    {
        q: "mero exam sakiyo, aba k garne?",
        a: "Badhai cha! Aaja ek din aaram gara. Result aauna aghi naya kura sikna suru garna sakchau - coding, driving, ki guitar?",
    },
    {
        q: "Tomorrow ko meeting cancel bhayo, team lai inform garne message lekhdeu.",
        a: "Hi team, bholi ko meeting cancel bhayo. Naya time pachi share garchhu. Thank you!",
    },
]

export function ChatFrame({ turns = ROMANIZED_TURNS, className }: { turns?: readonly Turn[]; className?: string }) {
    return (
        <AppFrame
            path="/kura"
            label={`${KURA.name} on ${BOLI_CHAT.id}: questions asked in Romanized Nepali and the mix, answered in the same script`}
            className={className}
            bodyClassName="grid content-start gap-3 sm:p-6"
        >
            <div className="flex min-w-0 items-center justify-between gap-3">
                <span className="truncate text-sm font-semibold text-boli-ink">{KURA.name}</span>
                <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-boli-ground px-2.5 py-0.5 font-mono text-xs text-boli-ink ring-1 ring-boli-line">
                    <span className="size-1.5 rounded-full bg-emerald-500" />
                    {BOLI_CHAT.id}
                </span>
            </div>
            {turns.map((t) => (
                <div key={t.q} className="grid gap-3">
                    <ChatBubble from="me">{t.q}</ChatBubble>
                    <ChatBubble>{t.a}</ChatBubble>
                </div>
            ))}
            <div className="mt-1 flex min-w-0 items-center justify-between gap-3 rounded-full bg-boli-ground px-4 py-2.5 text-[13px] text-boli-muted ring-1 ring-boli-line">
                <span className="truncate">Ask in English, Nepali or both</span>
                <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-boli-ink text-white">
                    <ArrowRight className="size-3.5" />
                </span>
            </div>
        </AppFrame>
    )
}
