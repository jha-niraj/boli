import { Skeleton } from "@repo/ui/components/ui/skeleton"
import { cn } from "@repo/ui/lib/utils"
import { JAWAF_CARD } from "@/components/jawaf/keys"

function CardHead() {
    return (
        <div className="flex flex-col gap-1.5">
            <Skeleton className="h-4 w-36 rounded" />
            <Skeleton className="h-3 w-72 max-w-full rounded" />
        </div>
    )
}

function Field() {
    return (
        <div className="flex flex-col gap-1.5">
            <Skeleton className="h-3.5 w-24 rounded" />
            <Skeleton className="h-9 w-full rounded-full" />
        </div>
    )
}

function SwitchRow() {
    return (
        <div className="flex items-center gap-3 py-1">
            <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                <Skeleton className="h-3.5 w-32 rounded" />
                <Skeleton className="h-3 w-64 max-w-full rounded" />
            </div>
            <Skeleton className="h-5 w-9 rounded-full" />
        </div>
    )
}

function Rows({ n }: { n: number }) {
    return (
        <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {Array.from({ length: n }, (_, i) => (
                <div key={i} className="flex items-center gap-3 py-3">
                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                        <Skeleton className="h-3.5 w-40 rounded" />
                        <Skeleton className="h-3 w-56 max-w-full rounded" />
                    </div>
                    <Skeleton className="h-4 w-4 rounded" />
                </div>
            ))}
        </div>
    )
}

/** Settings > Voice while its data loads: the three cards as drawn by VoiceTab. */
export function VoiceTabSkeleton() {
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className={cn(JAWAF_CARD, "flex flex-col gap-4 p-4 sm:p-5")}><CardHead /><SwitchRow /></div>
            <div className={cn(JAWAF_CARD, "flex flex-col gap-4 p-4 sm:p-5")}><CardHead /><Field /><Field /><Field /></div>
            <div className={cn(JAWAF_CARD, "flex flex-col gap-4 p-4 sm:p-5")}><CardHead /><Skeleton className="h-2 w-full rounded-full" /></div>
        </div>
    )
}

/** Settings > Bookings while its data loads: the switch card, then services, staff and rooms, hours and days off. */
export function BookingsTabSkeleton() {
    return (
        <div className="flex min-w-0 flex-col gap-4">
            <div className={cn(JAWAF_CARD, "flex flex-col gap-4 p-4 sm:p-5")}><CardHead /><SwitchRow /><SwitchRow /></div>
            <div className={cn(JAWAF_CARD, "flex flex-col gap-3 p-4 sm:p-5")}><CardHead /><Rows n={3} /></div>
            <div className={cn(JAWAF_CARD, "flex flex-col gap-3 p-4 sm:p-5")}><CardHead /><Rows n={2} /></div>
            <div className={cn(JAWAF_CARD, "flex flex-col gap-3 p-4 sm:p-5")}>
                <CardHead />
                {Array.from({ length: 7 }, (_, i) => (
                    <div key={i} className="flex items-center gap-3">
                        <Skeleton className="h-3.5 w-20 rounded" />
                        <Skeleton className="h-9 flex-1 rounded-full" />
                    </div>
                ))}
            </div>
            <div className={cn(JAWAF_CARD, "flex flex-col gap-3 p-4 sm:p-5")}><CardHead /><Rows n={1} /></div>
        </div>
    )
}
