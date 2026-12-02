import { Skeleton } from "@repo/ui/components/ui/skeleton"

/** The bubble's chat panel while the bot loads: the header row, the greeting with suggestions, the composer. */
export default function Loading() {
    return (
        <div className="flex h-dvh flex-col bg-boli-ground">
            <div className="flex flex-col gap-1.5 border-b border-neutral-200 px-4 py-3">
                <Skeleton className="h-5 w-44 rounded-md" />
                <Skeleton className="h-3 w-56 rounded-md" />
            </div>
            <div className="flex flex-1 flex-col gap-3 px-4 py-4">
                <div className="flex gap-2.5">
                    <Skeleton className="size-7 rounded-full" />
                    <Skeleton className="h-16 w-64 max-w-full rounded-2xl" />
                </div>
                <div className="flex flex-wrap gap-2 pl-10">
                    <Skeleton className="h-9 w-40 rounded-full" />
                    <Skeleton className="h-9 w-32 rounded-full" />
                </div>
            </div>
            <div className="px-3 pb-3 pt-2">
                <Skeleton className="h-[54px] w-full rounded-[1.75rem]" />
            </div>
        </div>
    )
}
