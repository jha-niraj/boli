"use client"

import { useQuery } from "@tanstack/react-query"
import { ExternalLink } from "lucide-react"
import { JAWAF_CHANNEL_LABELS } from "@repo/boli/jawaf"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { Skeleton } from "@repo/ui/components/ui/skeleton"
import { getJawafConversation } from "@/actions/jawaf/conversations.action"
import { ROUTES } from "@/lib/navigation"
import { fmtDate } from "../../_components/jawaf-bits"
import { TranscriptAside, TranscriptMessages } from "../[id]/_components/conversation-view"

/**
 * One conversation in the non-modal right sheet: the transcript first, then who the visitor is and the details. The
 * rows carry data-sheet-keep-open, so pressing another row swaps the sheet to it. "Open full page" goes to the
 * transcript page for a wider read or a link to share with the team.
 */
export function ConversationSheet({ id, open, onOpenChange, onExitComplete }: {
    id: string | null
    open: boolean
    onOpenChange: (open: boolean) => void
    onExitComplete: () => void
}) {
    const q = useQuery({
        queryKey: ["jawaf", "conversation", id],
        queryFn: async () => {
            const r = await getJawafConversation(id as string)
            if (!r.success) throw new Error(r.error ?? "Could not load the conversation")
            return r.data
        },
        enabled: !!id,
    })
    const t = q.data
    return (
        <Sheet open={open} onOpenChange={onOpenChange} onExitComplete={onExitComplete}>
            <SheetContent side="right" className="flex w-full flex-col gap-4 sm:max-w-[40rem]" data-sheet-keep-open="">
                <SheetHeader>
                    <SheetTitle className="truncate">{t?.bot.name ?? "Conversation"}</SheetTitle>
                    <SheetDescription className="truncate">
                        {t ? `${t.house ? "Demo" : t.workspaceName} - ${JAWAF_CHANNEL_LABELS[t.channel]} - ${fmtDate(t.startedAt, true)}` : "Loading"}
                    </SheetDescription>
                </SheetHeader>
                <ScrollArea orientation="vertical" className="min-h-0 flex-1">
                    <div className="flex min-w-0 flex-col gap-4 pb-2">
                        {q.isError ? (
                            <p className="text-sm text-neutral-700 dark:text-neutral-300">
                                The conversation could not be read.{" "}
                                <Button variant="link" size="sm" className="h-auto cursor-pointer p-0" onClick={() => { q.refetch().catch(() => undefined) }}>Try again</Button>
                            </p>
                        ) : !t ? (
                            <div className="flex flex-col gap-3">
                                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className={i % 2 ? "ms-auto h-10 w-2/3 rounded-2xl" : "h-16 w-4/5 rounded-2xl"} />)}
                                <Skeleton className="h-40 w-full rounded-2xl" />
                            </div>
                        ) : (
                            <>
                                <TranscriptMessages t={t} />
                                <TranscriptAside t={t} />
                            </>
                        )}
                    </div>
                </ScrollArea>
                <SheetFooter>
                    {id ? (
                        <Button asChild variant="outline" className="cursor-pointer gap-2 rounded-xl">
                            <AppLink href={ROUTES.jawafConversation(id)}><ExternalLink className="h-4 w-4" /> Open full page</AppLink>
                        </Button>
                    ) : null}
                </SheetFooter>
            </SheetContent>
        </Sheet>
    )
}
