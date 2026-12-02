import { Presentation } from "lucide-react"
import { Shimmer, TableSkeleton } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { StatBandSkeleton } from "@repo/ui/components/ui/stat-band"

export const DEMOS_TITLE = "Demos"
export const DEMOS_DESCRIPTION = "Demo bots built for prospects, and where each one stands"

/** Header (one primary action), the six-cell stage band, the search row (search + Follow-ups due) and the table. Shared by loading.tsx and the view. */
export function DemosSkeleton() {
    return (
        <PageSkeleton title={DEMOS_TITLE} description={DEMOS_DESCRIPTION} icon={<Presentation />} actions={1} primaryAction>
            <StatBandSkeleton count={6} />
            <div className="flex min-w-0 items-center gap-2">
                <Shimmer className="h-9 min-w-0 flex-1 rounded-xl sm:max-w-xs" />
                <Shimmer className="h-8 w-14 shrink-0 rounded-xl sm:w-40" />
            </div>
            <TableSkeleton rows={8} cols={8} />
        </PageSkeleton>
    )
}
