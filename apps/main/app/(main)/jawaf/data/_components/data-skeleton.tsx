import { Shimmer } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { cn } from "@repo/ui/lib/utils"
import { JAWAF_CARD } from "@/components/jawaf/keys"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"

function CardSkeleton({ rows, action }: { rows: number; action?: boolean }) {
    return (
        <section className={cn(JAWAF_CARD, "flex flex-col p-4 sm:p-5")}>
            <Shimmer className="h-4 w-48" />
            <Shimmer className="mt-1.5 h-3 w-72 max-w-full" />
            <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">
                {Array.from({ length: rows }).map((_, i) => (
                    <li key={i} className="flex min-w-0 items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                            <Shimmer className="h-3.5 w-40" />
                            <Shimmer className="mt-1.5 h-3 w-full" />
                        </div>
                        {action ? <Shimmer className="h-8 w-28 shrink-0 rounded-full" /> : null}
                    </li>
                ))}
            </ul>
        </section>
    )
}

/** Where your data lives (6 rows), Download (1 row + button), Delete (2 rows + buttons). Shared by loading.tsx. */
export function DataSkeleton() {
    const copy = JAWAF_PAGES.data
    return (
        <PageSkeleton title={copy.title} description={copy.description} icon={false} width="reading">
            <DataBodySkeleton />
        </PageSkeleton>
    )
}

export function DataBodySkeleton() {
    return (
        <>
            <CardSkeleton rows={6} />
            <CardSkeleton rows={1} action />
            <CardSkeleton rows={2} action />
        </>
    )
}
