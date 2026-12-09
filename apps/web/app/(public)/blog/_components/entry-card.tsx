import { AppLink } from "@repo/ui/components/app-link"
import { cn } from "@repo/ui/lib/utils"
import { DISPLAY } from "@repo/brand/type"
import { Cover } from "@/components/content/cover"
import { DraftBadge } from "@/components/content/draft-badge"
import { entryHref, formatContentDate, type ContentEntry } from "@/lib/content"

/**
 * One post or guide on an index page, in the landing's soft card (owner, 2026-12-10): a sand card with a hairline ring,
 * the pixel cover inset as the card's picture, then "date - category" (or the reading time for a guide), the title and
 * one short line under it. The whole card is one link. The title is the piece's own - never given a second line.
 *
 * Used by /blog, /blog/topics/[topic] and /guides. The article pages' "Read next" still uses components/content/post-card.
 */
export function EntryCard({ entry, headingLevel = 3, className }: { entry: ContentEntry; headingLevel?: 2 | 3; className?: string }) {
    const H = headingLevel === 2 ? "h2" : "h3"
    const meta = entry.kind === "blog" ? `${formatContentDate(entry.date)} - ${entry.category ?? ""}` : `${entry.readingMinutes} min read`
    return (
        <AppLink
            href={entryHref(entry)}
            className={cn(
                "group flex h-full min-w-0 cursor-pointer flex-col rounded-[22px] bg-boli-sand p-3 ring-1 ring-boli-ink/[0.05] transition-[box-shadow] duration-200 hover:shadow-[0_18px_40px_-26px_rgba(20,20,20,0.4)] hover:ring-boli-ink/15 motion-reduce:transition-none",
                className,
            )}
        >
            <Cover name={entry.cover} decorative rounded="rounded-[16px]" />
            <div className="flex min-w-0 flex-1 flex-col px-2 pb-2 pt-4">
                <p className="flex flex-wrap items-center gap-2 text-xs text-boli-muted">
                    <span>{meta}</span>
                    <DraftBadge draft={entry.draft} />
                </p>
                <H className="mt-2 text-xl leading-snug text-boli-ink" style={DISPLAY.card}>
                    {entry.title}
                </H>
                <p className="mt-1.5 line-clamp-2 text-sm leading-6 text-boli-text">{entry.summary}</p>
            </div>
        </AppLink>
    )
}
