"use client"

import { ArrowRight, Trash2 } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { Label } from "@repo/ui/components/ui/label"
import { Switch } from "@repo/ui/components/ui/switch"
import { cn } from "@repo/ui/lib/utils"
import { JAWAF_CARD } from "@/components/jawaf/keys"
import { ROUTES } from "@/lib/navigation"
import type { JawafBot } from "@/types/jawaf"
import { useSaveBot } from "./use-save-bot"

/**
 * Data: show sources on the public page, the training opt-in (off by default, said plainly), a link to the Data page,
 * and a pointer to delete there (owner, 2026-12-03: one careful delete path - Your data, with export first).
 */
export function DataTab({ bot, canManage }: { bot: JawafBot; canManage: boolean }) {
    const save = useSaveBot(bot.id)

    return (
        <div className="flex min-w-0 flex-col gap-4">
            <section className={cn(JAWAF_CARD, "flex flex-col p-4 sm:p-5")}>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">What visitors see</h2>
                <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">
                    <li className="flex min-w-0 items-center gap-3 py-3">
                        <div className="min-w-0 flex-1">
                            <Label htmlFor="d-sources" className="text-sm font-normal text-neutral-900 dark:text-white">Show sources on the public page</Label>
                            <p className="text-xs text-neutral-600 dark:text-neutral-400">Small numbered chips under each answer, linking to the page it came from. The playground always shows them.</p>
                        </div>
                        <Switch id="d-sources" checked={bot.showSources} disabled={!canManage || save.isPending} onCheckedChange={(v) => save.mutate({ showSources: v })} />
                    </li>
                </ul>
            </section>

            <section className={cn(JAWAF_CARD, "flex flex-col p-4 sm:p-5")}>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">Your data</h2>
                <ul className="mt-2 divide-y divide-neutral-200 dark:divide-neutral-800">
                    <li className="flex min-w-0 items-start gap-3 py-3">
                        <div className="min-w-0 flex-1">
                            <Label htmlFor="d-training" className="text-sm font-normal text-neutral-900 dark:text-white">Help improve Boli&apos;s models</Label>
                            <p className="text-xs leading-5 text-neutral-600 dark:text-neutral-400">
                                Off unless you turn it on. When on, Boli may use this bot&apos;s conversations to train its own open models, with names, phone numbers and other personal details removed first. Your knowledge (pages, files, facts) is never used. Turn it off any time.
                            </p>
                        </div>
                        <Switch id="d-training" checked={bot.trainingOptIn} disabled={!canManage || save.isPending} onCheckedChange={(v) => save.mutate({ trainingOptIn: v })} />
                    </li>
                    <li className="flex min-w-0 items-center gap-3 py-3">
                        <p className="min-w-0 flex-1 text-xs text-neutral-600 dark:text-neutral-400">Where everything is stored, which models read it, and what deleting removes.</p>
                        <Button asChild variant="outline" size="sm" className="shrink-0 cursor-pointer gap-1.5">
                            <AppLink href={ROUTES.jawafData}>Where your data lives <ArrowRight className="h-3.5 w-3.5" /></AppLink>
                        </Button>
                    </li>
                </ul>
            </section>

            {canManage ? (
                <section className={cn(JAWAF_CARD, "flex min-w-0 flex-col gap-3 p-4 sm:flex-row sm:items-center sm:p-5")}>
                    <div className="min-w-0 flex-1">
                        <h2 className="text-base font-semibold text-neutral-900 dark:text-white">Delete this bot</h2>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400">Deleting lives on the Your data page: download everything first, then delete only conversations and contacts, or the bot and everything under it.</p>
                    </div>
                    <Button asChild variant="outline" className="shrink-0 cursor-pointer gap-1.5 text-red-700 dark:text-red-400">
                        <AppLink href={ROUTES.jawafData}><Trash2 className="h-3.5 w-3.5" /> Delete on Your data</AppLink>
                    </Button>
                </section>
            ) : null}
        </div>
    )
}
