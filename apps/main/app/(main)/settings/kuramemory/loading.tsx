import { PageSkeleton } from "@repo/ui/components/ui/page"
import { KuraMemorySkeleton } from "../_components/settings-skeletons"

export default function Loading() {
    return (
        <PageSkeleton width="reading" title="Kura memory" description="Kura remembers these in every chat. Records always win over a memory." icon={false}>
            <KuraMemorySkeleton />
        </PageSkeleton>
    )
}
