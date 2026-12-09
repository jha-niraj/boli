import { cn } from "@repo/ui/lib/utils"
import { SAMPLE_DAYS, SAMPLE_USAGE } from "./sample"

/**
 * A month of use as columns of lit pixels - the pixel look used for data. Meant for a dark surface (BentoCard
 * tone="dark"). Defaults to the illustrative SAMPLE_USAGE month; pass `days` (0-5 per day) and `stats` to draw another.
 * Deterministic: no Math.random, so the server and the browser agree.
 */
export function PixelMonth({
    days = SAMPLE_DAYS,
    stats = [
        { label: "Tokens", value: SAMPLE_USAGE.tokensLabel },
        { label: "Credits spent", value: SAMPLE_USAGE.spentCredits },
        { label: "Days", value: `${SAMPLE_USAGE.activeDays}/${SAMPLE_USAGE.days}` },
    ],
    className,
}: {
    days?: readonly number[]
    stats?: readonly { label: string; value: string }[]
    className?: string
}) {
    return (
        <div className={cn("w-full max-w-[260px] rounded-2xl bg-black/30 p-3", className)}>
            <div className="mb-2 flex justify-between gap-2 text-white">
                {stats.map((s) => (
                    <span key={s.label} className="min-w-0">
                        <span className="block text-sm font-semibold tabular-nums">{s.value}</span>
                        <span className="block truncate text-xs text-white/60">{s.label}</span>
                    </span>
                ))}
            </div>
            <div className="flex items-end justify-between gap-[2px]">
                {days.map((h, i) => (
                    <span key={i} className="grid gap-[2px]">
                        {Array.from({ length: 6 }, (_, r) => (
                            <span key={r} className={cn("size-[5px] rounded-[1px]", 5 - r < h ? "bg-boli-sky-dark" : "bg-white/10")} />
                        ))}
                    </span>
                ))}
            </div>
        </div>
    )
}
