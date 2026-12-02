import { PageSkeleton } from "@repo/ui/components/ui/page"
import { Skeleton } from "@repo/ui/components/ui/skeleton"
import { JAWAF_CARD } from "@/components/jawaf/keys"
import { JAWAF_PAGES } from "../_components/jawaf-pages"

/**
 * Share's loading state: the real title, three tabs, the reading column with the status card (name + badge, one line,
 * the two checklist rows and the Go live row - the live card is shorter, the draft one is drawn because that is where
 * people arrive from setup) and the open tab's card (heading, line, the link row).
 */
export default function Loading() {
    const copy = JAWAF_PAGES.share
    return (
        <PageSkeleton title={copy.title} description={copy.description} icon={false} tabs={3} width="reading">
            <div className="flex min-w-0 flex-col gap-4 pb-8">
                <div className={`${JAWAF_CARD} overflow-hidden`}>
                    <div className="flex flex-col gap-1.5 p-4 sm:p-5">
                        <div className="flex items-center gap-2">
                            <Skeleton className="h-4 w-44 rounded" />
                            <Skeleton className="h-6 w-16 rounded-full" />
                        </div>
                        <Skeleton className="h-3 w-80 max-w-full rounded" />
                    </div>
                    <div className="divide-y divide-neutral-200 border-t border-neutral-200 dark:divide-neutral-800 dark:border-neutral-800">
                        {[0, 1].map((i) => (
                            <div key={i} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                                <Skeleton className="size-7 shrink-0 rounded-full" />
                                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                    <Skeleton className="h-3.5 w-40 rounded" />
                                    <Skeleton className="h-3 w-56 max-w-full rounded" />
                                </div>
                                <Skeleton className="h-8 w-16 shrink-0 rounded-full" />
                            </div>
                        ))}
                    </div>
                    <div className="flex items-center justify-between gap-3 border-t border-neutral-200 px-4 py-3 sm:px-5 dark:border-neutral-800">
                        <Skeleton className="h-3 w-48 rounded" />
                        <Skeleton className="h-8 w-24 rounded-full" />
                    </div>
                </div>
                <div className={`${JAWAF_CARD} flex flex-col gap-4 p-4 sm:p-5`}>
                    <div className="flex flex-col gap-1.5">
                        <Skeleton className="h-4 w-32 rounded" />
                        <Skeleton className="h-3 w-96 max-w-full rounded" />
                    </div>
                    <div className="flex items-center gap-2">
                        <Skeleton className="h-8 flex-1 rounded-full" />
                        <Skeleton className="h-8 w-24 rounded-full" />
                        <Skeleton className="h-8 w-20 rounded-full" />
                    </div>
                </div>
            </div>
        </PageSkeleton>
    )
}
