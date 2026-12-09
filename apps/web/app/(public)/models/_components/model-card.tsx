import { cn } from "@repo/ui/lib/utils"
import { ArtRoot } from "@repo/brand/art/art-root"
import { PixelCover } from "@repo/brand/art/covers/cover"
import { DISPLAY } from "@repo/brand/type"
import { API_PATHS, BOLI_CHAT, type BoliModel } from "@repo/boli"

/*
 * A model card the way a model hub shows one (owner, 2026-12-10: "a model card with facts, prices per 1M tokens in
 * rupees"): the id in mono with a Live dot, the base it runs, the facts as rows, the languages as chips and the two
 * prices as big numbers. Real content (a <dl>), not a drawing, so it reads to a screen reader too. Every value comes
 * from @repo/boli. The pixel cover is a small brand accent in the corner, not the content.
 */
export function ModelCard({ model = BOLI_CHAT, className }: { model?: BoliModel; className?: string }) {
    const p = model.pricePerMillion
    const facts: readonly [string, string][] = [
        ["Runs", model.label],
        ["Licence", `${model.licence}, open weights`],
        ["Context", `${model.contextTokens.toLocaleString("en-US")} tokens`],
        ["Endpoint", `POST ${API_PATHS.chatCompletions}`],
    ]
    return (
        <div
            className={cn(
                "w-full min-w-0 overflow-hidden rounded-[24px] bg-white font-sans ring-1 ring-boli-line shadow-[0_24px_50px_-34px_rgba(20,40,70,0.45)]",
                className,
            )}
        >
            <div className="flex min-w-0 items-start gap-4 bg-linear-to-b from-boli-sky-wash to-white p-5 sm:p-6">
                <div className="min-w-0 flex-1">
                    <p className="flex min-w-0 items-center gap-2">
                        <span className="truncate font-mono text-lg text-boli-ink">{model.id}</span>
                        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2 py-0.5 text-xs text-emerald-700 ring-1 ring-boli-line">
                            <span aria-hidden className="size-1.5 rounded-full bg-emerald-500" />
                            Live
                        </span>
                    </p>
                    <p className="mt-2 text-sm leading-6 text-boli-text">{model.blurb}</p>
                </div>
                <ArtRoot className="hidden w-20 shrink-0 overflow-hidden rounded-xl ring-1 ring-boli-line sm:block">
                    <div aria-hidden className="relative w-full" style={{ aspectRatio: "96 / 60" }}>
                        <div className="absolute inset-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full">
                            <PixelCover id="aboutBench" />
                        </div>
                    </div>
                </ArtRoot>
            </div>
            <dl className="divide-y divide-boli-line border-y border-boli-line px-5 text-sm sm:px-6">
                {facts.map(([k, v]) => (
                    <div key={k} className="flex min-w-0 items-baseline justify-between gap-4 py-2.5">
                        <dt className="shrink-0 text-boli-muted">{k}</dt>
                        <dd className={cn("min-w-0 truncate text-right text-boli-ink", k === "Endpoint" && "font-mono text-xs")}>{v}</dd>
                    </div>
                ))}
                <div className="grid gap-2 py-3">
                    <dt className="text-boli-muted">Reads</dt>
                    <dd className="flex flex-wrap gap-1.5">
                        {model.languages.map((l) => (
                            <span key={l} className="rounded-full bg-boli-ground px-2.5 py-0.5 text-xs text-boli-text ring-1 ring-boli-line">
                                {l}
                            </span>
                        ))}
                    </dd>
                </div>
            </dl>
            <div className="grid grid-cols-2 divide-x divide-boli-line">
                <Price label="Input" value={p.input} />
                <Price label="Output" value={p.output} />
            </div>
            <p className="border-t border-boli-line px-5 py-2.5 text-xs text-boli-muted sm:px-6">Per 1M tokens, in rupees. 1 credit = Rs 1.</p>
        </div>
    )
}

function Price({ label, value }: { label: string; value: number }) {
    return (
        <p className="min-w-0 px-5 py-4 sm:px-6">
            <span className="block text-xs text-boli-muted">{label}</span>
            <span className="mt-1 block text-4xl tabular-nums text-boli-ink" style={DISPLAY.number}>
                Rs {value}
            </span>
        </p>
    )
}
