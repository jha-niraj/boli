import type { Metadata } from "next"
import { Rss } from "lucide-react"
import { QuietBadge } from "@repo/brand/quiet-badge"
import { DISPLAY } from "@repo/brand/type"
import { Band } from "@/components/public/section"
import { ContentBody } from "@/components/content/content-body"
import { DraftBadge } from "@/components/content/draft-badge"
import { JsonLd } from "@/components/json-ld"
import { entryHref, formatContentDate, listChangelog, publishedEntries } from "@/lib/content"
import { CHANGELOG_FEED } from "@/lib/feed"
import { ROUTES } from "@/lib/routes"
import { breadcrumbSchema, collectionPageSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { IndexHero } from "../blog/_components/index-hero"

const DESCRIPTION = "Every change to Boli as it ships: the API, Kura, billing, docs and the site, newest first."

export const metadata: Metadata = pageMeta({ title: "Changelog", description: DESCRIPTION, path: ROUTES.changelog, feeds: [CHANGELOG_FEED] })

/**
 * The changelog: one timeline, newest first. Each entry is a dated MDX file (content/changelog) with tags for what it
 * touched; its anchor is its slug, so an entry can be linked (/changelog#kura). Site patterns (owner 2026-12-10): the
 * index hero, then each entry as a soft sand card on a white band with its date beside it (above it on a phone).
 * Entry titles are data: never given an italic second line.
 */
export default function ChangelogPage() {
    const entries = listChangelog()
    return (
        <>
            <JsonLd
                data={[
                    collectionPageSchema({
                        name: "Boli changelog",
                        description: DESCRIPTION,
                        path: ROUTES.changelog,
                        items: publishedEntries("changelog").map((e) => ({ name: e.title, path: entryHref(e) })),
                    }),
                    breadcrumbSchema([{ name: "Changelog", path: ROUTES.changelog }]),
                ]}
            />
            <IndexHero
                kicker="Changelog"
                title="What changed,"
                second="newest first."
                line="Every change to Boli as it ships: the API, Kura, billing, docs and the site."
            >
                <a
                    href={CHANGELOG_FEED.path}
                    className="inline-flex cursor-pointer items-center gap-2 text-sm text-boli-muted underline underline-offset-4 transition-colors hover:text-boli-ink"
                >
                    <Rss aria-hidden className="size-4" strokeWidth={1.75} />
                    Follow by RSS
                </a>
            </IndexHero>

            <Band tone="white" labelledBy="changelog-entries" className="border-t-0" innerClassName="py-14 sm:py-16 lg:py-20">
                <h2 id="changelog-entries" className="sr-only">
                    Every change
                </h2>
                {entries.length ? (
                    <ol className="grid gap-3">
                        {entries.map((e, i) => (
                            <li key={e.slug} id={e.slug} className="grid scroll-mt-24 gap-3 md:grid-cols-[180px_minmax(0,1fr)] md:gap-8">
                                <div className="flex items-center gap-3 md:flex-col md:items-start md:pt-7">
                                    <time dateTime={e.date} className="text-sm text-boli-muted">
                                        {formatContentDate(e.date)}
                                    </time>
                                    {i === 0 ? <QuietBadge tone="outline">Latest</QuietBadge> : null}
                                </div>
                                <article className="min-w-0 rounded-[22px] bg-boli-sand p-5 font-sans ring-1 ring-boli-ink/[0.05] sm:p-7">
                                    <div className="flex flex-wrap items-center gap-2">
                                        {e.tags.map((t) => (
                                            <QuietBadge key={t} tone="outline">{t}</QuietBadge>
                                        ))}
                                        <DraftBadge draft={e.draft} />
                                    </div>
                                    <h3 className="mt-3 text-[26px] leading-[1.15] text-boli-ink" style={DISPLAY.h3}>
                                        <a href={`#${e.slug}`} className="cursor-pointer hover:underline hover:decoration-boli-line hover:underline-offset-8">
                                            {e.title}
                                        </a>
                                    </h3>
                                    <div className="max-w-3xl [&>p:first-child]:mt-3">
                                        <ContentBody entry={e} />
                                    </div>
                                </article>
                            </li>
                        ))}
                    </ol>
                ) : (
                    <p className="rounded-[22px] bg-boli-sand px-6 py-10 text-center font-sans text-sm text-boli-muted ring-1 ring-boli-ink/[0.05]">Nothing published here yet.</p>
                )}
            </Band>
        </>
    )
}
