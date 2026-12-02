import { Shimmer } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { StatBandSkeleton } from "@repo/ui/components/ui/stat-band"
import { cn } from "@repo/ui/lib/utils"
import { JAWAF_CARD } from "@/components/jawaf/keys"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"
import { CHART_HEIGHT } from "./insights-consts"

/** One chart panel: title, hint, the plot at the real height. */
function PanelSkeleton({ wide }: { wide?: boolean }) {
    return (
        <div className={cn("flex min-w-0 flex-col rounded-2xl border border-border/60 bg-card p-4", wide && "lg:col-span-2")}>
            <Shimmer className="h-4 w-40" />
            <Shimmer className="mt-1.5 h-3 w-56 max-w-full" />
            <Shimmer className="mt-3 w-full rounded-lg" style={{ height: CHART_HEIGHT }} />
        </div>
    )
}

/** A question list card: heading, then divider rows. */
export function QuestionListSkeleton({ rows = 6 }: { rows?: number }) {
    return (
        <section className={cn(JAWAF_CARD, "flex flex-col")}>
            <div className="px-4 pb-2 pt-4">
                <Shimmer className="h-4 w-44" />
                <Shimmer className="mt-1.5 h-3 w-64 max-w-full" />
            </div>
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {Array.from({ length: rows }).map((_, i) => (
                    <li key={i} className="flex items-center gap-3 px-4 py-3">
                        <div className="min-w-0 flex-1">
                            <Shimmer className="h-3.5 w-3/4" />
                            <Shimmer className="mt-1.5 h-3 w-1/3" />
                        </div>
                        <Shimmer className="h-8 w-24 shrink-0 rounded-full" />
                    </li>
                ))}
            </ul>
        </section>
    )
}

/**
 * The window tabs (3), the five-cell band, the two question lists, then five chart panels (the last full width).
 * Shared by loading.tsx and the page's first paint.
 */
export function InsightsSkeleton() {
    const copy = JAWAF_PAGES.insights
    return (
        <PageSkeleton title={copy.title} description={copy.description} icon={false} tabs={3}>
            <StatBandSkeleton count={5} />
            <InsightsBodySkeleton />
        </PageSkeleton>
    )
}

export function InsightsBodySkeleton() {
    return (
        <>
            <div className="grid min-w-0 gap-3 lg:grid-cols-2">
                <QuestionListSkeleton />
                <QuestionListSkeleton />
            </div>
            <div className="grid min-w-0 gap-3 lg:grid-cols-2">
                <PanelSkeleton />
                <PanelSkeleton />
                <PanelSkeleton />
                <PanelSkeleton />
                <PanelSkeleton wide />
            </div>
        </>
    )
}
