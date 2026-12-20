"use client"

import { useState } from "react"
import { Slider } from "@repo/ui/components/ui/slider"
import { DISPLAY } from "@repo/brand/type"
import { BOLI_CHAT, costMicro, formatRupees } from "@repo/boli"
import { EXAMPLE_TURN } from "@/components/public/pricing"

/** Messages a day the slider stops at: even steps on a scale people think in, not a straight line to 10,000. */
const STOPS = [20, 50, 100, 250, 500, 1000, 2500, 5000, 10000] as const
const DAYS = 30
const n = (v: number) => v.toLocaleString("en-US")

/**
 * "What will it cost?" for the shared model: messages a day -> rupees a month, worked out from the real token price in
 * @repo/boli and one stated example message (EXAMPLE_TURN), so it is arithmetic and never a quote.
 */
export function CostCalculator() {
    const [i, setI] = useState(4)
    const perDay = STOPS[i] ?? STOPS[4]
    const month = formatRupees(costMicro(BOLI_CHAT, EXAMPLE_TURN.input * perDay * DAYS, EXAMPLE_TURN.output * perDay * DAYS))
    return (
        <div className="grid min-w-0 gap-8 rounded-3xl border border-boli-line bg-white p-6 sm:p-9">
            <div className="grid gap-4">
                <p id="messages-label" className="flex items-baseline justify-between gap-3 text-sm text-boli-text">
                    Messages a day <span className="text-xl font-semibold tabular-nums text-boli-ink">{n(perDay)}</span>
                </p>
                <Slider
                    aria-labelledby="messages-label"
                    value={[i]}
                    min={0}
                    max={STOPS.length - 1}
                    step={1}
                    onValueChange={(v) => setI(v[0] ?? 4)}
                    className="cursor-pointer"
                />
                <p className="flex justify-between text-xs tabular-nums text-boli-muted">
                    <span>{n(STOPS[0])}</span>
                    <span>{n(STOPS[STOPS.length - 1] ?? 0)}</span>
                </p>
            </div>
            <div className="border-t border-boli-line pt-6" aria-live="polite">
                <p className="text-sm text-boli-text">About</p>
                <p className="text-[52px] leading-none tabular-nums text-boli-ink sm:text-[64px]" style={DISPLAY.number}>
                    {month}
                </p>
                <p className="mt-2 text-sm text-boli-text">a month on {BOLI_CHAT.id}, the shared model</p>
            </div>
            <p className="text-sm leading-6 text-boli-muted">
                Counts {DAYS} days and a message of {EXAMPLE_TURN.input} tokens in and {EXAMPLE_TURN.output} out, about a paragraph each way. Longer messages cost more.
            </p>
        </div>
    )
}
