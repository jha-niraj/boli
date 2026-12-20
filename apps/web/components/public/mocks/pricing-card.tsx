"use client"

import { useState } from "react"
import { ArrowRight, Check } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { PillButton } from "@repo/brand/pill-button"
import { Segmented } from "@repo/brand/segmented"
import { DISPLAY } from "@repo/brand/type"
import { BOLI_CHAT, CREDIT_PACKS, KURA, WELCOME_CREDITS, type CreditPackId } from "@repo/boli"
import { millionsFor } from "@/components/public/pricing"
import { BILLING_URL, SIGNUP_URL } from "@/lib/app-links"

/*
 * One pricing card with a pack switch (owner pick, 2026-12-10): the shared Segmented picks a pack from CREDIT_PACKS and
 * the card shows its credits, price, bonus and roughly how far it goes on boli-chat. Every number is read from
 * @repo/boli. "Start free" goes to sign-up (the welcome credits); "Buy this pack" opens Billing with the pack picked
 * (sign-in first when signed out) - the payment itself happens in the app.
 */

const n = (v: number) => v.toLocaleString("en-US")
/** Builder: the first pack with bonus credits, so the switch opens on something worth showing. */
const DEFAULT_PACK: CreditPackId = CREDIT_PACKS[2].id

export function PricingCard({ className, initial = DEFAULT_PACK }: { className?: string; initial?: CreditPackId }) {
    const [id, setId] = useState<CreditPackId>(initial)
    const pack = CREDIT_PACKS.find((p) => p.id === id) ?? CREDIT_PACKS[0]
    const bonus = pack.credits - pack.rupees
    const millions = millionsFor(pack.credits, BOLI_CHAT.pricePerMillion.output)
    return (
        <div className={cn("w-full min-w-0 max-w-md overflow-hidden rounded-[24px] bg-white font-sans ring-1 ring-boli-line shadow-[0_24px_50px_-34px_rgba(20,40,70,0.45)]", className)}>
            <div className="grid gap-4 bg-linear-to-b from-boli-sky-wash to-white p-5 sm:p-6">
                <div className="flex items-baseline justify-between gap-3">
                    <p className="min-w-0">
                        <span className="text-5xl italic tabular-nums text-boli-ink" style={DISPLAY.number}>
                            {n(pack.credits)}
                        </span>
                        <span className="ml-2 text-sm text-boli-text">credits</span>
                    </p>
                    {bonus > 0 ? (
                        <span className="shrink-0 rounded-full bg-white px-2.5 py-0.5 text-xs text-boli-sky-ink ring-1 ring-boli-line">+{n(bonus)} bonus</span>
                    ) : null}
                </div>
                <p className="text-sm text-boli-text">
                    <span className="text-2xl font-semibold tabular-nums text-boli-ink">Rs {n(pack.rupees)}</span> once - the {pack.name} pack
                </p>
                <Segmented
                    label="Credit pack"
                    size="sm"
                    value={pack.id}
                    onValueChange={setId}
                    options={CREDIT_PACKS.map((p) => ({ value: p.id, label: `Rs ${n(p.rupees)}` }))}
                    className="flex w-full [&>*]:flex-1 [&>*]:px-1"
                />
            </div>
            <ul className="grid gap-2.5 px-5 pt-5 text-sm sm:px-6 text-boli-text">
                {[
                    `About ${n(millions)}M tokens of answers on ${BOLI_CHAT.id}`,
                    `${KURA.name} chat and the API from one balance`,
                    "Pay with eSewa or Khalti, no card needed",
                    "Credits never expire, nothing renews",
                ].map((l) => (
                    <li key={l} className="flex gap-2">
                        <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-boli-sky-ink" />
                        <span className="min-w-0">{l}</span>
                    </li>
                ))}
            </ul>
            <div className="grid gap-3 p-5 sm:p-6">
                <PillButton asChild size="lg" className="w-full">
                    <a href={SIGNUP_URL}>
                        Start with {WELCOME_CREDITS} free credits <ArrowRight aria-hidden strokeWidth={1.75} />
                    </a>
                </PillButton>
                <PillButton asChild variant="secondary" className="w-full">
                    <a href={BILLING_URL({ pack: pack.id })}>Buy the {pack.name} pack</a>
                </PillButton>
            </div>
        </div>
    )
}
