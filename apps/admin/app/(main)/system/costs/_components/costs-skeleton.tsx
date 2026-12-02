import { Receipt } from "lucide-react"
import { ChartCardSkeleton, TableSkeleton } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { Skeleton } from "@repo/ui/components/ui/skeleton"
import { StatBandSkeleton } from "@repo/ui/components/ui/stat-band"

export const COSTS_TITLE = "Costs"
export const COSTS_DESCRIPTION = "What Boli pays its vendors, in NPR with INR and the vendor's own currency"

/** The Overview tab's shape (the page opens on it). Shared by loading.tsx and the client's loading branch. */
export function CostsSkeleton() {
    return (
        <PageSkeleton title={COSTS_TITLE} description={COSTS_DESCRIPTION} icon={<Receipt />} tabs={2} body="page">
            <Skeleton className="h-5 w-72 max-w-full rounded" />
            <StatBandSkeleton count={4} />
            <div className="grid gap-3 lg:grid-cols-2">
                <ChartCardSkeleton height={176} />
                <ChartCardSkeleton height={176} />
            </div>
            <TableSkeleton rows={3} cols={6} />
            <TableSkeleton rows={5} cols={6} />
        </PageSkeleton>
    )
}
