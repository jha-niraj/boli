import type { Metadata } from "next"
import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { DISPLAY } from "@repo/brand/type"
import { Band, SectionHead } from "@/components/public/section"
import { Cover } from "@/components/content/cover"
import { DraftBadge } from "@/components/content/draft-badge"
import { JsonLd } from "@/components/json-ld"
import { TopicChips } from "@/components/content/topic-chips"
import { BLOG_CATEGORIES, entryHref, formatContentDate, listPosts, publishedEntries, topicsInUse, type ContentEntry } from "@/lib/content"
import { BLOG_FEED } from "@/lib/feed"
import { ROUTES } from "@/lib/routes"
import { breadcrumbSchema, collectionPageSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { BlogBrowser } from "./_components/blog-browser"
import { EntryCard } from "./_components/entry-card"
import { IndexHero } from "./_components/index-hero"

const DESCRIPTION = "Stories from Boli: launches, product notes and research on open AI for Nepali, Romanized Nepali and English."

export const metadata: Metadata = pageMeta({ title: "Blog", description: DESCRIPTION, path: ROUTES.blog, feeds: [BLOG_FEED] })

/**
 * The blog (site patterns, owner 2026-12-10, plan/web/site/site-redesign-hearagent.md task 7): the hero band with a
 * two-line title and the topics, the newest post as a card on its right; then, on a white band, category tabs, a search
 * box and a grid of soft cards (pixel covers kept). Static: the tab and the search filter in the browser (BlogBrowser).
 * Post titles are data: never given an italic second line.
 */
export default function BlogIndex() {
    const posts = listPosts()
    const featured = posts[0]
    const topics = topicsInUse()
    return (
        <>
            <JsonLd
                data={[
                    collectionPageSchema({
                        name: "Boli blog",
                        description: DESCRIPTION,
                        path: ROUTES.blog,
                        items: publishedEntries("blog").map((p) => ({ name: p.title, path: entryHref(p) })),
                    }),
                    breadcrumbSchema([{ name: "Blog", path: ROUTES.blog }]),
                ]}
            />
            <IndexHero
                kicker="Blog"
                title="Notes from the valley,"
                second="as we build."
                line="What we ship, what we measure and what we learn running open AI for Nepal."
                aside={featured ? <Featured entry={featured} /> : undefined}
            >
                {topics.length ? (
                    <nav aria-label="Topics" className="flex flex-wrap items-center gap-x-3 gap-y-2">
                        <TopicChips topics={topics.map((t) => t.id)} />
                        <AppLink href={ROUTES.blogTopics} className="cursor-pointer text-xs text-boli-muted underline underline-offset-4 transition-colors hover:text-boli-ink">
                            All topics
                        </AppLink>
                    </nav>
                ) : null}
            </IndexHero>

            <Band tone="white" labelledBy="all-posts" className="border-t-0" innerClassName="py-14 sm:py-16 lg:py-20">
                <SectionHead kicker="Every post" id="all-posts" title="Launches, notes" second="and what we measured." className="mb-10 sm:mb-12" />
                {posts.length ? (
                    <BlogBrowser
                        categories={BLOG_CATEGORIES}
                        items={posts.map((p) => ({
                            slug: p.slug,
                            category: p.category ?? "",
                            haystack: `${p.title} ${p.summary} ${p.category ?? ""} ${p.tags.join(" ")}`.toLowerCase(),
                            card: <EntryCard entry={p} headingLevel={3} />,
                        }))}
                    />
                ) : (
                    <div className="rounded-[22px] bg-boli-sand px-6 py-12 text-center font-sans ring-1 ring-boli-ink/[0.05]">
                        <p className="text-base font-semibold text-boli-ink">The first posts are being written</p>
                        <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-boli-muted">
                            Until then, the changelog has every change as it ships, and the docs get you to a first call in five minutes.
                        </p>
                        <div className="mt-5 flex justify-center gap-4 text-sm">
                            <AppLink href={ROUTES.changelog} className="cursor-pointer text-boli-sky-ink underline underline-offset-4">
                                Changelog
                            </AppLink>
                            <AppLink href={ROUTES.docs} className="cursor-pointer text-boli-sky-ink underline underline-offset-4">
                                Docs
                            </AppLink>
                        </div>
                    </div>
                )}
            </Band>
        </>
    )
}

/** The newest post as the hero's right column: a white card (the hero band is the ground) with its cover inset. */
function Featured({ entry }: { entry: ContentEntry }) {
    return (
        <section aria-labelledby="featured-title" className="min-w-0">
            <AppLink
                href={entryHref(entry)}
                className="group block cursor-pointer rounded-[22px] bg-white p-3 ring-1 ring-boli-ink/[0.06] shadow-[0_30px_60px_-30px_rgba(20,40,70,0.35)] transition-[box-shadow] duration-200 hover:ring-boli-ink/15 motion-reduce:transition-none"
            >
                <Cover name={entry.cover} rounded="rounded-[16px]" decorative />
                <div className="min-w-0 px-2 pb-2 pt-4">
                    <p className="flex flex-wrap items-center gap-2 text-xs text-boli-muted">
                        <span>Latest</span>
                        <span aria-hidden>-</span>
                        <time dateTime={entry.date}>{formatContentDate(entry.date)}</time>
                        <span aria-hidden>-</span>
                        <span>{entry.category}</span>
                        <DraftBadge draft={entry.draft} />
                    </p>
                    <h2 id="featured-title" className="mt-2 text-[26px] leading-[1.1] text-boli-ink sm:text-[30px]" style={DISPLAY.h3}>
                        {entry.title}
                    </h2>
                    <p className="mt-2 line-clamp-2 text-sm leading-6 text-boli-text">{entry.summary}</p>
                    <span className="mt-4 inline-flex items-center gap-2 text-sm font-[450] text-boli-ink">
                        Read the post <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                    </span>
                </div>
            </AppLink>
        </section>
    )
}
