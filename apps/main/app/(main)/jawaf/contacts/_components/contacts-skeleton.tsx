import { FilterBarSkeleton, TableSkeleton } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { StatBandSkeleton } from "@repo/ui/components/ui/stat-band"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"

/** Export CSV in the header, the five-cell band, the search + two filters row and the table. Shared by loading.tsx. */
export function ContactsSkeleton() {
    const copy = JAWAF_PAGES.contacts
    return (
        <PageSkeleton title={copy.title} description={copy.description} icon={false} actions={1}>
            <StatBandSkeleton count={5} />
            <FilterBarSkeleton filters={2} inCard={false} />
            <TableSkeleton rows={10} cols={7} />
        </PageSkeleton>
    )
}
