import { MessagesSquare } from "lucide-react"
import { FilterBarSkeleton, TableSkeleton } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { StatBandSkeleton } from "@repo/ui/components/ui/stat-band"

export const CONVERSATIONS_TITLE = "Conversations"
export const CONVERSATIONS_DESCRIPTION = "Every visitor conversation across all bots, last 30 days"

/** The five-cell band, the search + two filters row and the table. Shared by loading.tsx and the view. */
export function ConversationsSkeleton() {
    return (
        <PageSkeleton title={CONVERSATIONS_TITLE} description={CONVERSATIONS_DESCRIPTION} icon={<MessagesSquare />}>
            <StatBandSkeleton count={5} />
            <FilterBarSkeleton filters={2} inCard={false} />
            <TableSkeleton rows={10} cols={8} />
        </PageSkeleton>
    )
}
