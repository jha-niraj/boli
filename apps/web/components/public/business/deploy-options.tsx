import type { LucideIcon } from "lucide-react"
import { Building2, Cloud, Server } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { BoliMark } from "@repo/brand/boli-mark"
import { QuietBadge } from "@repo/brand/quiet-badge"
import { DISPLAY } from "@repo/brand/type"
import { revealStep } from "@/components/public/section"

/*
 * Where a business's model can run (owner's pick, 2026-12-21, plan/web/site/business-story.md): four places, from the
 * shared API to the business's own building. Said from the owner's side - whose place it is, who shares it, who looks
 * after it - because VPC, single-tenant and GPU-hours mean nothing to a school or a shop. Only "Shared" is live; the
 * other three are what we are setting up with the first businesses, and the badge on each card says so.
 */

export type DeployId = "shared" | "own" | "cloud" | "server"

export type DeployOption = {
    id: DeployId
    title: string
    line: string
    /** Whose place the model runs in: the label on the drawing. */
    place: string
    stage: "live" | "first"
    suits: string
    runs: string
    pays: string
    data: string
}

export const DEPLOY_OPTIONS: readonly DeployOption[] = [
    {
        id: "shared",
        title: "Shared on Boli",
        line: "One open model that everyone calls. Pay for what you use.",
        place: "Boli",
        stage: "live",
        suits: "Trying an idea, or light use",
        runs: "Boli",
        pays: "You pay per token, from credits",
        data: "Passes through Boli. We keep token counts and cost, never the text",
    },
    {
        id: "own",
        title: "Your own, run by Boli",
        line: "A model tuned for you, on a machine that serves only you.",
        place: "Boli",
        stage: "first",
        suits: "Daily work with your own data",
        runs: "Boli",
        pays: "We rent the machine and bill you monthly in rupees",
        data: "Stays in the space set aside for you",
    },
    {
        id: "cloud",
        title: "In your cloud account",
        line: "We set it up inside the cloud you already use, and look after it there.",
        place: "Your cloud",
        stage: "first",
        suits: "Teams that already run on a cloud",
        runs: "Boli, with access you control",
        pays: "You pay your cloud for the machine, and us for the work",
        data: "Stays in your account",
    },
    {
        id: "server",
        title: "On your own server",
        line: "The model runs on a machine in your own building.",
        place: "Your building",
        stage: "first",
        suits: "Work with strict data rules",
        runs: "Your team and ours, together",
        pays: "You own the machine, and pay us for the work",
        data: "Never has to leave your building",
    },
]

const PLACE_ICON: Record<DeployId, LucideIcon | null> = { shared: null, own: null, cloud: Cloud, server: Building2 }

/** The place as a drawing: a box named for whose it is, with your model inside (and the neighbours, when shared). */
function PlaceDrawing({ o }: { o: DeployOption }) {
    const Icon = PLACE_ICON[o.id]
    const yours = o.id === "cloud" || o.id === "server"
    return (
        <div aria-hidden className={cn("flex h-[168px] min-w-0 flex-col rounded-2xl p-3 ring-1", yours ? "bg-boli-sky-wash ring-boli-sky/30" : "bg-boli-ground ring-boli-line")}>
            <span className="flex items-center gap-1.5 text-xs text-boli-muted">
                {Icon ? <Icon strokeWidth={1.6} className="size-3.5 shrink-0" /> : <BoliMark className="h-3.5 w-auto shrink-0" />}
                {o.place}
            </span>
            <div className="flex min-h-0 flex-1 items-center justify-center">
                {o.id === "shared" ? (
                    <div className="grid justify-items-center gap-2.5">
                        <ModelChip label="One model" />
                        <span className="flex gap-1.5">
                            {["Others", "You", "Others"].map((w, i) => (
                                <span key={i} className={cn("rounded-full px-2 py-0.5 text-xs", w === "You" ? "bg-boli-ink text-white" : "bg-white text-boli-muted ring-1 ring-boli-line")}>
                                    {w}
                                </span>
                            ))}
                        </span>
                    </div>
                ) : (
                    <div className={cn("grid justify-items-center gap-2.5 rounded-xl px-5 py-4", o.id === "own" && "border border-dashed border-boli-sky-ink/50 bg-white")}>
                        <ModelChip label="Your model" own />
                        <span className="rounded-full bg-boli-ink px-2 py-0.5 text-xs text-white">Only you</span>
                    </div>
                )}
            </div>
        </div>
    )
}

export function ModelChip({ label, own = false }: { label: string; own?: boolean }) {
    return (
        <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-[13px] ring-1", own ? "bg-boli-sky-ink text-white ring-boli-sky-ink" : "bg-white text-boli-ink ring-boli-line")}>
            <Server strokeWidth={1.6} className="size-3.5 shrink-0" />
            {label}
        </span>
    )
}

export function StageBadge({ stage }: { stage: DeployOption["stage"] }) {
    return stage === "live" ? <QuietBadge tone="live">Live now</QuietBadge> : <QuietBadge tone="outline">First businesses</QuietBadge>
}

export function DeployOptions({ className }: { className?: string }) {
    return (
        <ul className={cn("grid gap-3 sm:grid-cols-2 lg:grid-cols-4", className)}>
            {DEPLOY_OPTIONS.map((o, i) => (
                <li key={o.id} data-reveal={revealStep(i)} className="flex min-w-0 flex-col rounded-3xl border border-boli-line bg-white p-3">
                    <PlaceDrawing o={o} />
                    <div className="flex flex-1 flex-col gap-2 px-2 pb-2 pt-4">
                        <div className="flex">
                            <StageBadge stage={o.stage} />
                        </div>
                        <h3 className="text-[22px] leading-tight text-boli-ink" style={DISPLAY.card}>
                            {o.title}
                        </h3>
                        <p className="text-sm leading-6 text-boli-text">{o.line}</p>
                        <p className="mt-auto border-t border-boli-line pt-3 text-sm leading-6 text-boli-muted">{o.suits}</p>
                    </div>
                </li>
            ))}
        </ul>
    )
}
