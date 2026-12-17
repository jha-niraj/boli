"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Check, RotateCcw } from "lucide-react"
import { JAWAF_CHANNEL_LABELS } from "@repo/boli/jawaf"
import { Button } from "@repo/ui/components/ui/button"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { Skeleton } from "@repo/ui/components/ui/skeleton"
import { toast } from "@repo/ui/components/ui/toast"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { getJawafConversation, markJawafConversationHandled } from "@/actions/jawaf/inbox.action"
import { INBOX_KEYS } from "@/components/jawaf/inbox-bits"
import { unwrap } from "@/components/jawaf/keys"
import { formatDateTime } from "@/lib/platform-display"
import type { JawafCallSuggestion } from "@/types/jawaf-call"
import type { JawafTranscriptMessage } from "@/types/jawaf-inbox"
import { CallSection } from "./call-section"
import { Transcript } from "./transcript"

/**
 * One conversation in the non-modal right sheet. The rows carry data-sheet-keep-open, so pressing another row swaps
 * the sheet to it. The footer marks it handled (or back to not handled). A voice call (`callId`) shows its call
 * section (recording, review, follow-ups, questions it could not answer, credits) above the transcript.
 */
export function ConversationSheet({ botId, id, callId, title, open, onOpenChange, onExitComplete, canAnswer, onFix, onAddKnowledge }: {
    botId: string
    id: string | null
    /** The row's visitor name or first question, shown while the transcript loads. */
    title: string | null
    open: boolean
    onOpenChange: (open: boolean) => void
    onExitComplete: () => void
    canAnswer: boolean
    onFix: (question: string, reply: JawafTranscriptMessage) => void
    /** The call this conversation is, when it is one. */
    callId?: string | null
    onAddKnowledge?: (s: JawafCallSuggestion) => void
}) {
    const queryClient = useQueryClient()
    const q = useQuery({
        queryKey: INBOX_KEYS.conversation(botId, id),
        queryFn: async () => unwrap(await getJawafConversation({ botId, id: id as string }), "The conversation could not be read."),
        enabled: !!id,
    })
    const t = q.data
    const handled = useMutation({
        mutationFn: async (value: boolean) => unwrap(await markJawafConversationHandled({ botId, id: id as string, handled: value }), "That could not be saved."),
        onSuccess: async (_r, value) => {
            toast.success(value ? "Marked handled" : "Marked not handled")
            await Promise.all([
                queryClient.invalidateQueries({ queryKey: INBOX_KEYS.conversation(botId, id) }),
                queryClient.invalidateQueries({ queryKey: INBOX_KEYS.conversations(botId) }),
            ])
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "That could not be saved."),
    })
    const visitor = t?.contacts.flatMap((c) => c.fields).find((f) => f.key === "name")?.value ?? null

    return (
        <Sheet open={open} onOpenChange={onOpenChange} onExitComplete={onExitComplete}>
            <SheetContent side="right" className="flex w-full flex-col gap-4 sm:max-w-[40rem]" data-sheet-keep-open="">
                <SheetHeader>
                    <SheetTitle className="truncate">{visitor ?? title ?? "Conversation"}</SheetTitle>
                    <SheetDescription className="truncate">
                        {t ? `${JAWAF_CHANNEL_LABELS[t.channel]} - started ${formatDateTime(t.startedAt)}` : "Loading the conversation"}
                    </SheetDescription>
                </SheetHeader>
                <ScrollArea orientation="vertical" className="-mx-6 min-h-0 flex-1">
                    <div className="flex min-w-0 flex-col gap-4 px-6 pb-2">
                        {q.isError ? (
                            <p className="text-sm text-neutral-700 dark:text-neutral-300">
                                {q.error instanceof Error ? q.error.message : "The conversation could not be read."}{" "}
                                <Button variant="link" size="sm" className="h-auto cursor-pointer p-0" onClick={() => { q.refetch().catch(() => undefined) }}>Try again</Button>
                            </p>
                        ) : !t ? (
                            <div className="flex flex-col gap-3">
                                {[0, 1, 2, 3].map((i) => <Skeleton key={i} className={i % 2 ? "h-16 w-4/5 rounded-2xl" : "ms-auto h-10 w-2/3 rounded-2xl"} />)}
                                <Skeleton className="h-40 w-full rounded-2xl" />
                            </div>
                        ) : (
                            <>
                                {callId ? <CallSection key={callId} botId={botId} callId={callId} canAnswer={canAnswer} onAddKnowledge={(s) => onAddKnowledge?.(s)} /> : null}
                                {callId ? <h3 className="text-sm font-semibold text-neutral-900 dark:text-white">Transcript</h3> : null}
                                <Transcript t={t} onFix={canAnswer ? onFix : undefined} />
                            </>
                        )}
                    </div>
                </ScrollArea>
                {t && canAnswer ? (
                    <SheetFooter>
                        {t.handledAt ? (
                            <Button type="button" variant="outline" className="cursor-pointer gap-2" disabled={handled.isPending} onClick={() => handled.mutate(false)}>
                                {handled.isPending ? <InlineLoader size={14} label="Saving" /> : <RotateCcw className="h-4 w-4" />} Mark not handled
                            </Button>
                        ) : (
                            <Button type="button" className="cursor-pointer gap-2" disabled={handled.isPending} onClick={() => handled.mutate(true)}>
                                {handled.isPending ? <InlineLoader size={14} label="Saving" /> : <Check className="h-4 w-4" />} Mark handled
                            </Button>
                        )}
                    </SheetFooter>
                ) : null}
            </SheetContent>
        </Sheet>
    )
}
