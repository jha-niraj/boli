"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Brain, Pin, Plus } from "lucide-react"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { Button } from "@repo/ui/components/ui/button"
import { ConfirmPopover } from "@repo/ui/components/ui/confirm-popover"
import { EmptyState } from "@repo/ui/components/ui/empty-state"
import { Label } from "@repo/ui/components/ui/label"
import { Page } from "@repo/ui/components/ui/page"
import { RelativeTime } from "@repo/ui/components/ui/relative-time"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@repo/ui/components/ui/sheet"
import { Switch } from "@repo/ui/components/ui/switch"
import { Textarea } from "@repo/ui/components/ui/textarea"
import { toast } from "@repo/ui/components/ui/toast"
import { addKuraMemory, editKuraMemory, forgetKuraMemory, getKuraMemory } from "@/actions/kura-memory.action"
import {
    MEMORY_KIND_LABELS, MEMORY_KIND_VALUES, MEMORY_MAX_CHARS,
    type KuraMemoryData, type KuraMemoryItem, type MemoryKindValue, type MemoryScopeValue,
} from "@/types/kura-memory"
import { Section } from "../../profile/_components/section"

const MEMORY_KEY = ["kura", "memory"] as const

const isKind = (v: string): v is MemoryKindValue => (MEMORY_KIND_VALUES as readonly string[]).includes(v)

/** What the sheet edits: a new memory (no id) or an existing one. */
interface Draft {
    id: string | null
    scope: MemoryScopeValue
    kind: MemoryKindValue
    text: string
    pinned: boolean
}

const newDraft = (scope: MemoryScopeValue): Draft => ({ id: null, scope, kind: scope === "user" ? "preference" : "fact", text: "", pinned: false })
const draftOf = (m: KuraMemoryItem): Draft => ({ id: m.id, scope: m.scope, kind: m.kind, text: m.text, pinned: m.pinned })

/**
 * Settings > Kura memory (plan/main/kura/kura-tools.md task 19): what Kura remembers for this person (Mine) and for the
 * workspace. Kura saves them from a chat only after a "Remember this?" card; here they are added, edited, pinned and
 * forgotten. Workspace memories: the owner and members who manage Jawaf change them; everyone else reads them.
 */
export function KuraMemoryView({ initial }: { initial: KuraMemoryData }) {
    const queryClient = useQueryClient()
    const { data } = useQuery({
        queryKey: MEMORY_KEY,
        queryFn: async () => {
            const r = await getKuraMemory()
            if (!r.success) throw new Error(r.error ?? "Kura memory could not be loaded.")
            return r.data
        },
        initialData: initial,
    })
    const [open, setOpen] = React.useState(false)
    const [draft, setDraft] = React.useState<Draft | null>(null)

    const openDraft = (d: Draft) => { setDraft(d); setOpen(true) }
    const refresh = () => queryClient.invalidateQueries({ queryKey: MEMORY_KEY })

    const forget = async (m: KuraMemoryItem) => {
        const r = await forgetKuraMemory({ id: m.id })
        if (!r.success) {
            toast.error(r.error ?? "Kura could not forget that.")
            throw new Error("forget failed")
        }
        toast.success("Forgotten")
        if (draft?.id === m.id) setOpen(false)
        await refresh()
    }

    if (!data.hasKura) {
        return (
            <Page width="reading" title="Kura memory" description="Kura remembers these in every chat.">
                <EmptyState icon={<Brain />} title="No Kura in this workspace" description={`You do not have Kura in ${data.workspaceName}. Ask its owner, or switch workspace.`} />
            </Page>
        )
    }

    return (
        <Page width="reading" title="Kura memory" description="Kura remembers these in every chat. Records always win over a memory.">
            <div className="flex w-full flex-col gap-3">
                <Section
                    title="Just you"
                    description={`Only you see these. Kura follows them in all your chats in ${data.workspaceName}.`}
                    action={<AddButton onClick={() => openDraft(newDraft("user"))} />}
                >
                    <MemoryList
                        items={data.mine}
                        canChange
                        empty={"Nothing yet. Say \"remember\" or \"always\" in a Kura chat, or add one here."}
                        onEdit={(m) => openDraft(draftOf(m))}
                        onForget={forget}
                    />
                </Section>

                <Section
                    title="The whole workspace"
                    description={data.canCurate
                        ? `Everyone in ${data.workspaceName} shares these. Pinned ones go into every chat; Kura looks up the rest when they matter.`
                        : `Everyone in ${data.workspaceName} shares these. Only the owner, or someone who manages Jawaf, can change them.`}
                    action={data.canCurate ? <AddButton onClick={() => openDraft(newDraft("workspace"))} /> : undefined}
                >
                    <MemoryList
                        items={data.workspace}
                        canChange={data.canCurate}
                        empty={data.canCurate ? "Nothing yet. Add rules and facts everyone's Kura should know, like \"we are closed on Saturdays\"." : "Nothing yet. The owner can add rules and facts here for everyone's Kura."}
                        onEdit={(m) => openDraft(draftOf(m))}
                        onForget={forget}
                    />
                </Section>
            </div>

            <MemorySheet
                open={open}
                onOpenChange={setOpen}
                draft={draft}
                canCurate={data.canCurate}
                workspaceName={data.workspaceName}
                onExitComplete={() => setDraft(null)}
                onSaved={refresh}
            />
        </Page>
    )
}

function AddButton({ onClick }: { onClick: () => void }) {
    return (
        <Button type="button" size="sm" variant="outline" className="cursor-pointer gap-1.5" data-sheet-keep-open="" onClick={onClick}>
            <Plus className="h-3.5 w-3.5" />
            Add
        </Button>
    )
}

function MemoryList({ items, canChange, empty, onEdit, onForget }: {
    items: KuraMemoryItem[]
    canChange: boolean
    /** One quiet line, like the other settings sections (owner, 2026-12-22: the big empty art looked out of place). */
    empty: string
    onEdit: (m: KuraMemoryItem) => void
    onForget: (m: KuraMemoryItem) => Promise<void>
}) {
    if (!items.length) return <p className="text-sm text-neutral-600 dark:text-neutral-400">{empty}</p>
    return (
        <ScrollArea orientation="vertical" viewportClassName="max-h-[48rem]">
            <ul className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {items.map((m) => (
                    <li key={m.id} className="flex min-w-0 flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0 flex-1">
                            <p className="break-words text-sm font-medium text-neutral-900 dark:text-white">{m.text}</p>
                            <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-neutral-600 dark:text-neutral-400">
                                <span>{MEMORY_KIND_LABELS[m.kind].label}</span>
                                {m.pinned ? (
                                    <>
                                        <span aria-hidden>-</span>
                                        <span className="inline-flex items-center gap-1"><Pin className="h-3 w-3" aria-hidden />In every chat</span>
                                    </>
                                ) : null}
                                <span aria-hidden>-</span>
                                <span>Updated <RelativeTime value={m.updatedAt} /></span>
                            </p>
                        </div>
                        {canChange ? (
                            <div className="flex shrink-0 items-center gap-1">
                                <Button type="button" size="sm" variant="ghost" className="cursor-pointer" data-sheet-keep-open="" onClick={() => onEdit(m)}>Edit</Button>
                                <ConfirmPopover
                                    title="Forget this?"
                                    description="Kura stops using it in every chat."
                                    confirmLabel="Forget"
                                    onConfirm={() => onForget(m)}
                                    align="end"
                                >
                                    <Button type="button" size="sm" variant="ghost" className="cursor-pointer" data-sheet-keep-open="">Forget</Button>
                                </ConfirmPopover>
                            </div>
                        ) : null}
                    </li>
                ))}
            </ul>
        </ScrollArea>
    )
}

/** Add or edit one memory. Non-modal: pressing another row's Edit swaps it (the form re-keys on the id). */
function MemorySheet({ open, onOpenChange, draft, canCurate, workspaceName, onExitComplete, onSaved }: {
    open: boolean
    onOpenChange: (open: boolean) => void
    draft: Draft | null
    canCurate: boolean
    workspaceName: string
    onExitComplete: () => void
    onSaved: () => Promise<void>
}) {
    return (
        <Sheet open={open} onOpenChange={onOpenChange} onExitComplete={onExitComplete}>
            <SheetContent side="right" className="flex w-full flex-col gap-4">
                <SheetHeader>
                    <SheetTitle>{draft?.id ? "Edit memory" : "Add a memory"}</SheetTitle>
                    <SheetDescription>Kura uses it in every chat. Records always win over a memory.</SheetDescription>
                </SheetHeader>
                {draft ? (
                    <MemoryForm
                        key={draft.id ?? `new-${draft.scope}`}
                        draft={draft}
                        canCurate={canCurate}
                        workspaceName={workspaceName}
                        onCancel={() => onOpenChange(false)}
                        onSaved={async () => { onOpenChange(false); await onSaved() }}
                    />
                ) : null}
            </SheetContent>
        </Sheet>
    )
}

function MemoryForm({ draft, canCurate, workspaceName, onCancel, onSaved }: {
    draft: Draft
    canCurate: boolean
    workspaceName: string
    onCancel: () => void
    onSaved: () => Promise<void>
}) {
    const [scope, setScope] = React.useState<MemoryScopeValue>(draft.scope)
    const [kind, setKind] = React.useState<MemoryKindValue>(draft.kind)
    const [text, setText] = React.useState(draft.text)
    const [pinned, setPinned] = React.useState(draft.pinned)
    const editing = draft.id !== null

    const save = useMutation({
        mutationFn: async () => {
            const words = text.trim()
            if (draft.id) {
                const r = await editKuraMemory({ id: draft.id, kind, text: words, ...(scope === "workspace" ? { pinned } : {}) })
                if (!r.success) throw new Error(r.error ?? "The memory could not be saved.")
                return false
            }
            const r = await addKuraMemory({ scope, kind, text: words, ...(scope === "workspace" ? { pinned } : {}) })
            if (!r.success) throw new Error(r.error ?? "The memory could not be saved.")
            return r.data.existed
        },
        onSuccess: async (existed) => {
            toast.success(existed ? "Already remembered" : editing ? "Saved" : "Kura will remember this")
            await onSaved()
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The memory could not be saved."),
    })

    const valid = text.trim().length >= 3 && text.length <= MEMORY_MAX_CHARS

    return (
        <form className="flex min-h-0 flex-1 flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (valid && !save.isPending) save.mutate() }}>
            <ScrollArea orientation="vertical" className="-mx-6 min-h-0 flex-1">
                <div className="flex flex-col gap-4 px-6 pb-2">
                    {!editing ? (
                        <div className="flex flex-col gap-1.5">
                            <Label htmlFor="memory-scope">For</Label>
                            <Select value={scope} onValueChange={(v) => setScope(v === "workspace" && canCurate ? "workspace" : "user")}>
                                <SelectTrigger id="memory-scope" className="h-9 w-full text-sm">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent emptyMessage="No choices">
                                    <SelectItem value="user">Just you</SelectItem>
                                    {canCurate ? <SelectItem value="workspace">Everyone in {workspaceName}</SelectItem> : null}
                                </SelectContent>
                            </Select>
                        </div>
                    ) : null}

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="memory-kind">Kind</Label>
                        <Select value={kind} onValueChange={(v) => { if (isKind(v)) setKind(v) }}>
                            <SelectTrigger id="memory-kind" className="h-9 w-full text-sm">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent emptyMessage="No kinds">
                                {MEMORY_KIND_VALUES.map((k) => <SelectItem key={k} value={k}>{MEMORY_KIND_LABELS[k].label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400">{MEMORY_KIND_LABELS[kind].hint}</p>
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="memory-text">What Kura should remember</Label>
                        <Textarea
                            id="memory-text"
                            value={text}
                            onChange={(e) => setText(e.target.value)}
                            maxLength={MEMORY_MAX_CHARS}
                            placeholder={scope === "user" ? "Reply to me in Romanized Nepali" : "We are closed on Saturdays"}
                            className="field-sizing-content min-h-20 text-sm"
                        />
                        <p className="text-xs text-neutral-600 dark:text-neutral-400">{text.length} of {MEMORY_MAX_CHARS} characters. One short line works best.</p>
                    </div>

                    {scope === "workspace" ? (
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <Label htmlFor="memory-pinned">In every chat</Label>
                                <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">Pinned: sent with every message. Off: Kura looks it up when a question needs it.</p>
                            </div>
                            <Switch id="memory-pinned" checked={pinned} onCheckedChange={setPinned} className="cursor-pointer" />
                        </div>
                    ) : null}
                </div>
            </ScrollArea>
            <SheetFooter>
                <Button type="button" variant="outline" className="cursor-pointer" onClick={onCancel}>Cancel</Button>
                <Button type="submit" disabled={!valid || save.isPending} className="cursor-pointer gap-2">
                    {save.isPending ? <InlineLoader size={14} label="Saving" /> : null}
                    {editing ? "Save changes" : "Remember"}
                </Button>
            </SheetFooter>
        </form>
    )
}
