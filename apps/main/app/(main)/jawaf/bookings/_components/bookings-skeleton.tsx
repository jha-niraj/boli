import { TableSkeleton } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { StatBandSkeleton } from "@repo/ui/components/ui/stat-band"
import { BOOKINGS_COPY, BOOKINGS_TABS } from "./bookings-bits"

/** Add booking in the header, four tabs, the three-cell band and the table. Shared by loading.tsx. */
export function BookingsSkeleton() {
    return (
        <PageSkeleton title={BOOKINGS_COPY.title} description={BOOKINGS_COPY.description} icon={false} tabs={BOOKINGS_TABS.length} actions={1}>
            <StatBandSkeleton count={3} />
            <TableSkeleton rows={10} cols={7} />
        </PageSkeleton>
    )
}
