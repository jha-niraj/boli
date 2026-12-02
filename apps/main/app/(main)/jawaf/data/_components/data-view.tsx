"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Download, Trash2 } from "lucide-react"
import { downloadBlob } from "@repo/core/documents"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@repo/ui/components/ui/dialog"
import { Input } from "@repo/ui/components/ui/input"
import { Label } from "@repo/ui/components/ui/label"
import { Page } from "@repo/ui/components/ui/page"
import { toast } from "@repo/ui/components/ui/toast"
import { cn } from "@repo/ui/lib/utils"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { deleteJawafBotEverything, deleteJawafConversationsData, exportJawafBotData, getJawafDataSummary } from "@/actions/jawaf/data.action"
import { JAWAF_CARD, JAWAF_ROOT, unwrap } from "@/components/jawaf/keys"
import { setCurrentJawafBot } from "@/lib/jawaf/bot-cookie"
import type { JawafCan } from "@/lib/jawaf/current-bot"
import { ROUTES } from "@/lib/navigation"
import { formatDay } from "@/lib/platform-display"
import type { JawafDataSummary } from "@/types/jawaf-insights"
import { JAWAF_PAGES } from "../../_components/jawaf-pages"

const fmt = (n: number) => n.toLocaleString("en-US")
const plural = (n: number, one: string, many = `${one}s`) => `${fmt(n)} ${n === 1 ? one : many}`

function bytes(n: number): string {
    if (n < 1024) return `${fmt(n)} bytes`
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`
    return `${(n / (1024 * 1024)).toFixed(1)} MB`
}

type DeleteKind = "conversations" | "bot"

/**
 * Jawaf > Your data for the selected bot (plan/repo/polish/jawaf-complete-round.md task E): plain answers about where
 * each kind of data lives, with this bot's counts; one JSON download of everything; and the two deletes (owner
 * decision 2026-12-03) behind a Dialog that offers the download first and asks for the bot's name typed out. The
 * download and the deletes are for the owner or Jawaf Settings access; the server checks the same.
 */
export function DataView({ botId, botName, initialData, can }: { botId: string; botName: string; initialData: JawafDataSummary; can: JawafCan }) {
    const copy = JAWAF_PAGES.data
    const [deleting, setDeleting] = React.useState<DeleteKind | null>(null)
    const [dialogOpen, setDialogOpen] = React.useState(false)

    const summary = useQuery({
        queryKey: ["jawaf", "data", botId],
        queryFn: async () => unwrap(await getJawafDataSummary(botId), "What is stored could not be read."),
        initialData,
    })
    const s = summary.data

    const exporter = useMutation({
        mutationFn: async () => unwrap(await exportJawafBotData(botId), "The download could not be made."),
        onSuccess: (f) => {
            downloadBlob(new Blob([f.json], { type: "application/json" }), f.filename)
            toast.success("Downloaded", { description: f.capped ? "The newest conversations and contacts are in it - the file has a size cap." : `${f.filename} is in your downloads.` })
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The download could not be made."),
    })

    const open = (k: DeleteKind) => { setDeleting(k); setDialogOpen(true) }
    const conversationsLine = s.conversations
        ? `${plural(s.conversations, "conversation")}, ${plural(s.messages, "message")}${s.firstConversationAt ? ` since ${formatDay(s.firstConversationAt)}` : ""}`
        : "No conversations yet"

    return (
        <Page title={copy.title} description={copy.description} width="reading">
            {summary.isError ? <p className="text-xs text-neutral-600 dark:text-neutral-400">The counts could not be refreshed. The ones below are the last loaded.</p> : null}

            <Card title="Where your data lives" hint={`What ${botName} keeps, and where.`}>
                <Row label="Knowledge" value={`${plural(s.pages, "page")} read, ${plural(s.facts, "fact section")}, ${plural(s.qa, "Q&A", "Q&A")}, ${plural(s.notes, "note")}`}>
                    In Boli&apos;s database (Neon Postgres, Singapore). When a visitor asks, only the approved facts and Q&A and the matching passages are sent to the model with the question.
                </Row>
                <Row label="Search index" value={s.chunks ? plural(s.chunks, "passage") : "Nothing indexed yet"}>
                    Your knowledge cut into short passages, each with a vector, in the same database - it is how the bot finds the right passage. It is rebuilt when your knowledge changes.
                </Row>
                <Row label="Files" value={s.files ? `${plural(s.files, "file")}, ${bytes(s.fileBytes)}` : "No files uploaded"}>
                    Stored privately in Cloudflare R2, never public. Sarvam reads each file once to pull out its text; after that the bot uses only the text.
                </Row>
                <Row label="Conversations" value={conversationsLine}>
                    What visitors typed and what the bot answered, in Boli&apos;s database. Visitors do not sign in: a random id in a cookie remembers them for 30 days on the same device. Spoken questions are turned into text by Sarvam; the recording is not kept.
                </Row>
                <Row label="Contacts" value={s.contacts ? plural(s.contacts, "contact") : "No contacts yet"}>
                    Only what a visitor typed into the contact form: name, phone and the fields you ask for in Settings.
                </Row>
                <Row label="Who reads it" value="Boli's own open models">
                    No closed model (such as ChatGPT or Claude) reads your data. Training on your conversations is off unless you turn it on in{" "}
                    <AppLink href={`${ROUTES.jawafSettings}?tab=data`} className="text-boli-sky-ink underline-offset-2 hover:underline">Settings &gt; Data</AppLink>.
                </Row>
            </Card>

            <Card title="Download everything" hint="One JSON file you can keep or open in any editor.">
                <li className="flex min-w-0 flex-col gap-3 py-3 sm:flex-row sm:items-center">
                    <p className="min-w-0 flex-1 text-xs leading-5 text-neutral-600 dark:text-neutral-400">
                        Settings, facts, Q&A, notes, the list of pages and files, every conversation with its messages, and contacts. For contacts as a spreadsheet, use{" "}
                        <AppLink href={ROUTES.jawafContacts} className="text-boli-sky-ink underline-offset-2 hover:underline">Contacts &gt; Export CSV</AppLink>.
                    </p>
                    {can.manage ? (
                        <Button type="button" size="sm" variant="outline" className="shrink-0 cursor-pointer gap-1.5" disabled={exporter.isPending} onClick={() => exporter.mutate()}>
                            {exporter.isPending ? <InlineLoader size={14} label="Preparing" /> : <Download className="h-3.5 w-3.5" />} Download JSON
                        </Button>
                    ) : null}
                </li>
            </Card>

            <Card title="Delete" hint="Both are immediate and cannot be undone. Credits already spent are not returned.">
                <li className="flex min-w-0 flex-col gap-3 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                        <p className="text-sm text-neutral-900 dark:text-white">Delete conversations and contacts</p>
                        <p className="text-xs leading-5 text-neutral-600 dark:text-neutral-400">Every conversation, message and contact of {botName}. The bot, its knowledge and its link keep working.</p>
                    </div>
                    {can.manage ? (
                        <Button type="button" size="sm" variant="outline" className="shrink-0 cursor-pointer gap-1.5 text-red-700 dark:text-red-400" onClick={() => open("conversations")}>
                            <Trash2 className="h-3.5 w-3.5" /> Delete conversations
                        </Button>
                    ) : null}
                </li>
                <li className="flex min-w-0 flex-col gap-3 py-3 sm:flex-row sm:items-center">
                    <div className="min-w-0 flex-1">
                        <p className="text-sm text-neutral-900 dark:text-white">Delete the bot and everything</p>
                        <p className="text-xs leading-5 text-neutral-600 dark:text-neutral-400">{botName}, its pages, files, facts, Q&A, notes, search index, conversations and contacts. The public link and widget stop working.</p>
                    </div>
                    {can.manage ? (
                        <Button type="button" size="sm" variant="outline" className="shrink-0 cursor-pointer gap-1.5 text-red-700 dark:text-red-400" onClick={() => open("bot")}>
                            <Trash2 className="h-3.5 w-3.5" /> Delete bot
                        </Button>
                    ) : null}
                </li>
                {!can.manage ? (
                    <li className="py-3 text-xs text-neutral-600 dark:text-neutral-400">Only the workspace owner, or someone with Jawaf Settings access, can download or delete.</li>
                ) : null}
            </Card>

            <DeleteDialog
                kind={deleting}
                botId={botId}
                botName={botName}
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                exporting={exporter.isPending}
                onExport={() => exporter.mutate()}
            />
        </Page>
    )
}

function Card({ title, hint, children }: { title: string; hint: string; children: React.ReactNode }) {
    return (
        <section className={cn(JAWAF_CARD, "flex flex-col p-4 sm:p-5")}>
            <h2 className="text-base font-semibold text-neutral-900 dark:text-white">{title}</h2>
            <p className="text-xs text-neutral-600 dark:text-neutral-400">{hint}</p>
            <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">{children}</ul>
        </section>
    )
}

function Row({ label, value, children }: { label: string; value: string; children: React.ReactNode }) {
    return (
        <li className="flex min-w-0 flex-col gap-1 py-3">
            <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                <p className="text-sm font-medium text-neutral-900 dark:text-white">{label}</p>
                <p className="min-w-0 text-xs tabular-nums text-neutral-700 dark:text-neutral-300">{value}</p>
            </div>
            <p className="text-xs leading-5 text-neutral-600 dark:text-neutral-400">{children}</p>
        </li>
    )
}

const DIALOG: Record<DeleteKind, { title: (name: string) => string; goes: string; stays: string; button: string }> = {
    conversations: {
        title: (name) => `Delete ${name}'s conversations and contacts?`,
        goes: "Every conversation, message, rating and contact is deleted at once.",
        stays: "The bot, its knowledge, its settings and its public link stay as they are.",
        button: "Delete conversations",
    },
    bot: {
        title: (name) => `Delete ${name} and everything?`,
        goes: "The bot, its pages, uploaded files, facts, Q&A, notes, search index, conversations and contacts are deleted at once.",
        stays: "The public link and the widget stop working. Your other bots and your credits stay.",
        button: "Delete forever",
    },
}

function DeleteDialog({ kind, botId, botName, open, onOpenChange, exporting, onExport }: {
    kind: DeleteKind | null
    botId: string
    botName: string
    open: boolean
    onOpenChange: (o: boolean) => void
    exporting: boolean
    onExport: () => void
}) {
    const queryClient = useQueryClient()
    const [typed, setTyped] = React.useState("")
    React.useEffect(() => { if (!open) setTyped("") }, [open])

    const remove = useMutation({
        mutationFn: async (k: DeleteKind) => {
            if (k === "conversations") {
                const r = unwrap(await deleteJawafConversationsData({ botId, confirmName: typed }), "The conversations could not be deleted.")
                return { kind: k, conversations: r.conversations, contacts: r.contacts, filesFailed: 0 }
            }
            const r = unwrap(await deleteJawafBotEverything({ botId, confirmName: typed }), "The bot could not be deleted.")
            return { kind: k, conversations: 0, contacts: 0, filesFailed: r.filesFailed }
        },
        onSuccess: async (r) => {
            if (r.kind === "conversations") {
                toast.success("Deleted", { description: `${plural(r.conversations, "conversation")} and ${plural(r.contacts, "contact")}.` })
                onOpenChange(false)
                await queryClient.invalidateQueries({ queryKey: JAWAF_ROOT })
                return
            }
            setCurrentJawafBot(null)
            queryClient.removeQueries({ queryKey: JAWAF_ROOT })
            toast.success(`${botName} deleted`)
            // A full load: the switcher and every Jawaf page start again without the bot (setup, or the next bot).
            window.location.assign(ROUTES.jawaf)
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "That could not be deleted."),
    })

    const text = kind ? DIALOG[kind] : null
    const match = typed.trim().toLowerCase() === botName.trim().toLowerCase()
    const busy = remove.isPending

    return (
        <Dialog open={open} onOpenChange={(o) => { if (!busy) onOpenChange(o) }}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>{text?.title(botName) ?? "Delete"}</DialogTitle>
                    <DialogDescription>{text?.goes}</DialogDescription>
                </DialogHeader>
                <form className="flex flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (kind && match && !busy) remove.mutate(kind) }}>
                    <p className="text-xs leading-5 text-neutral-600 dark:text-neutral-400">{text?.stays}</p>
                    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-neutral-200 p-3 dark:border-neutral-800">
                        <p className="min-w-0 flex-1 text-xs leading-5 text-neutral-700 dark:text-neutral-300">Keep a copy first: one JSON file with everything.</p>
                        <Button type="button" size="sm" variant="outline" className="shrink-0 cursor-pointer gap-1.5" disabled={exporting || busy} onClick={onExport}>
                            {exporting ? <InlineLoader size={14} label="Preparing" /> : <Download className="h-3.5 w-3.5" />} Download
                        </Button>
                    </div>
                    <div className="flex flex-col gap-1.5">
                        <Label htmlFor="data-delete-name">Type <span className="font-semibold">{botName}</span> to confirm</Label>
                        <Input id="data-delete-name" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" className="h-9 text-sm" />
                    </div>
                    <DialogFooter>
                        <Button type="button" variant="outline" className="cursor-pointer" onClick={() => onOpenChange(false)} disabled={busy}>Cancel</Button>
                        <Button type="submit" variant="destructive" className="cursor-pointer gap-2" disabled={!match || busy || !kind}>
                            {busy ? <InlineLoader size={14} label="Deleting" /> : null} {text?.button ?? "Delete"}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    )
}
