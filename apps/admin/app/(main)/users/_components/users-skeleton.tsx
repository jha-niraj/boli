import { Users } from "lucide-react"
import { FilterBarSkeleton, TableSkeleton } from "@repo/ui/components/skeleton-kit"
import { PageSkeleton } from "@repo/ui/components/ui/page"
import { StatBandSkeleton } from "@repo/ui/components/ui/stat-band"

export const PEOPLE_TITLE = "People"
export const PEOPLE_DESCRIPTION = "Everyone with an account, and the admins who run this console."

/**
 * The People page while it loads: header with the two tabs (Users | Platform admins), the four-cell band, then the
 * Users toolbar and grid, or the admins table (`tab="admins"`, no toolbar).
 */
export function UsersSkeleton({ tab = "users", tabs = 2 }: { tab?: "users" | "admins"; tabs?: number }) {
    return (
        <PageSkeleton title={PEOPLE_TITLE} description={PEOPLE_DESCRIPTION} icon={<Users />} tabs={tabs}>
            <StatBandSkeleton count={4} />
            {tab === "users" ? (
                <>
                    <FilterBarSkeleton filters={2} inCard={false} />
                    <TableSkeleton rows={8} cols={5} withAvatar withPagination />
                </>
            ) : (
                <TableSkeleton rows={6} cols={5} withAvatar />
            )}
        </PageSkeleton>
    )
}
