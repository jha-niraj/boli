import { FilterBarSkeleton, TableSkeleton } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { StatBandSkeleton } from "@repo/ui/components/ui/stat-band"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"

/** The six-cell band (calls included), the search + two filters row and the table. Shared by loading.tsx and the view. */
export function ConversationsSkeleton() {
    const copy = JAWAF_PAGES.conversations
    return (
        <PageSkeleton title={copy.title} description={copy.description} icon={false}>
            <StatBandSkeleton count={6} />
            <FilterBarSkeleton filters={2} inCard={false} />
            <TableSkeleton rows={10} cols={8} />
        </PageSkeleton>
    )
}
