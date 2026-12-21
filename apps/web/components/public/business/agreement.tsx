import type { ReactNode } from "react"
import { ArtRoot } from "@repo/brand/art/art-root"
import { BoliMark } from "@repo/brand/boli-mark"
import { DhakaStrip } from "@repo/brand/dhaka-strip"
import { DISPLAY } from "@repo/brand/type"
import { Band, Lead, SectionHead, revealStep } from "@/components/public/section"

/*
 * What goes in writing, drawn as the agreement itself: a sheet with a Dhaka edge, four clauses and a place for each
 * side to sign (owner, 2026-12-21: "we can work on something for this one as well"). On the landing and /enterprise.
 * These are commitments, so each must be one the owner is ready to sign. No certificates, no uptime figure and no
 * customer names - there are none yet. The lines stay empty: nobody has signed this drawing.
 */
export const CLAUSES: readonly { title: string; line: string }[] = [
    { title: "Your data trains only your model", line: "We use it for your work and for nothing else. No other customer's model learns from it." },
    { title: "You know what is running", line: "The open model we started from, its licence, and which version is live." },
    { title: "Your people stay in charge", line: "You decide what it may do alone, and what waits for a person." },
    { title: "You can leave with it", line: "The tuned model and your data go with you. The base model is open, so another team can run it." },
]

/** `aside` sits under the lead in the left column (the /new preview puts a clay figure there). */
export function AgreementSection({ tone = "white", aside, children }: { tone?: "ground" | "white"; aside?: ReactNode; children?: ReactNode }) {
    return (
        <Band id="promises" tone={tone} labelledBy="promises-title">
            <div className="grid gap-12 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-16">
                <div className="min-w-0 self-start lg:sticky lg:top-28">
                    <SectionHead kicker="What we put in writing" id="promises-title" title="A model of your own" second="should belong to you." titleClassName="sm:text-[48px]" />
                    <Lead className="max-w-sm">So we write it down before any work starts, in words you do not need a lawyer to read.</Lead>
                    {aside}
                </div>
                <div data-reveal="1" className="min-w-0 overflow-hidden rounded-[22px] border border-boli-ink/10 bg-white shadow-[0_30px_60px_-40px_rgba(20,40,70,0.4)]">
                    <ArtRoot>
                        <DhakaStrip tone="sky" scale={1.5} />
                    </ArtRoot>
                    <div className="p-6 sm:p-10">
                        <p className="text-[26px] leading-tight text-boli-ink" style={DISPLAY.h3}>
                            Between Boli and your business
                        </p>
                        <ol className="mt-6 divide-y divide-boli-line border-y border-boli-line">
                            {CLAUSES.map((c, i) => (
                                <li key={c.title} data-reveal={revealStep(i + 1)} className="grid grid-cols-[2rem_minmax(0,1fr)] py-5">
                                    <span aria-hidden className="text-lg tabular-nums text-boli-sky-ink" style={DISPLAY.card}>
                                        {i + 1}
                                    </span>
                                    <div className="min-w-0">
                                        <h3 className="text-[20px] leading-snug text-boli-ink" style={DISPLAY.card}>
                                            {c.title}
                                        </h3>
                                        <p className="mt-1 text-sm leading-6 text-boli-text">{c.line}</p>
                                    </div>
                                </li>
                            ))}
                        </ol>
                        <div aria-hidden className="mt-12 grid grid-cols-2 gap-6 text-xs text-boli-muted sm:gap-12">
                            <span className="flex items-center gap-1.5 border-t border-boli-ink/40 pt-2">
                                <BoliMark className="h-3 w-auto" /> For Boli
                            </span>
                            <span className="border-t border-boli-ink/40 pt-2">For your business</span>
                        </div>
                    </div>
                </div>
            </div>
            {children}
        </Band>
    )
}
