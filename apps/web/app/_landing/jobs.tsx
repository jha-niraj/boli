import { ArrowDown } from "lucide-react"
import { DISPLAY } from "@repo/brand/type"
import { Band, revealStep, SectionHead } from "@/components/public/section"
import type { ClayId } from "./clay"
import { ClayArt, CLAY_GROUND } from "./clay-art"

/*
 * What a model of your own does all day: one ordinary job per kind of business, drawn as what comes in and what comes
 * out, with a clay person doing it (owner, 2026-12-21, plan/web/site/landing-clay.md). Samples, never customers - the
 * line under the cards says so.
 */
const JOBS: readonly { figure: ClayId; who: string; job: string; comesIn: string; comesOut: string }[] = [
    { figure: "school", who: "Schools", job: "Sends each parent's message to the right desk.", comesIn: "chhori ko admission ko lagi k k chahinchha?", comesOut: "Admission desk" },
    { figure: "shop", who: "Shops", job: "Spots the orders that need a call today.", comesIn: "order gareko 3 din bhayo, ajhai aayena", comesOut: "Late delivery, call back" },
    { figure: "finance", who: "Offices", job: "Turns a stack of bills into rows you can check.", comesIn: "Bill 0412, jamma Rs 11,300, VAT sahit", comesOut: "Total 11,300 / VAT 1,300" },
    { figure: "developer", who: "Software teams", job: "Adds Nepali to a product you already sell.", comesIn: "malai yo mahina ko report dekhau", comesOut: "Open the monthly report" },
]

export function Jobs() {
    return (
        <Band id="jobs" tone="white" labelledBy="jobs-title">
            <SectionHead kicker="What it does for you" id="jobs-title" title="The everyday work," second="done the way you do it." />
            <ul className="mt-12 grid gap-3 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
                {JOBS.map((j, i) => (
                    <li key={j.who} data-reveal={revealStep(i)} className="flex min-w-0 flex-col overflow-hidden rounded-3xl border border-boli-line bg-boli-ground">
                        <div className="aspect-[4/4.4] overflow-hidden" style={{ background: CLAY_GROUND }}>
                            <ClayArt id={j.figure} className="h-full" />
                        </div>
                        <div className="flex flex-1 flex-col gap-2 p-5">
                            <h3 className="text-2xl leading-tight text-boli-ink" style={DISPLAY.card}>
                                {j.who}
                            </h3>
                            <p className="text-sm leading-6 text-boli-text">{j.job}</p>
                            <div className="mt-auto grid justify-items-start gap-1.5 pt-4 text-[13px] leading-5">
                                <p className="w-full rounded-2xl rounded-bl-md bg-white px-3.5 py-2.5 text-boli-ink ring-1 ring-boli-line">{j.comesIn}</p>
                                <ArrowDown aria-label="becomes" strokeWidth={1.6} className="ml-3 size-4 text-boli-muted" />
                                <p className="w-full rounded-2xl bg-boli-ink px-3.5 py-2.5 text-white">{j.comesOut}</p>
                            </div>
                        </div>
                    </li>
                ))}
            </ul>
            <p data-reveal="2" className="mt-5 text-sm text-boli-muted">
                Examples of the kind of work we want to take on. Yours will be different.
            </p>
        </Band>
    )
}
