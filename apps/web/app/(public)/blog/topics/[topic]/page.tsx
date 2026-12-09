import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { AppLink } from "@repo/ui/components/app-link"
import { Band, SectionHead } from "@/components/public/section"
import { Breadcrumb } from "@/components/content/breadcrumb"
import { TopicChips } from "@/components/content/topic-chips"
import { JsonLd } from "@/components/json-ld"
import { entriesOnTopic, entryHref, isTopicId, publishedOnTopic, topicsInUse, TOPICS } from "@/lib/content"
import { BLOG_FEED } from "@/lib/feed"
import { ROUTES } from "@/lib/routes"
import { breadcrumbSchema, collectionPageSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { EntryCard } from "../../_components/entry-card"
import { IndexHero } from "../../_components/index-hero"

/** One hub per topic with something on it; any other id is a 404 (a hub is never built empty). */
export const dynamicParams = false

export function generateStaticParams() {
    return topicsInUse().map((t) => ({ topic: t.id }))
}

export async function generateMetadata({ params }: { params: Promise<{ topic: string }> }): Promise<Metadata> {
    const { topic } = await params
    if (!isTopicId(topic)) return {}
    const t = TOPICS[topic]
    return pageMeta({
        title: t.title,
        description: t.description,
        path: ROUTES.blogTopic(topic),
        feeds: [BLOG_FEED],
        // Only drafts on it (development): the hub must not be indexed before anything on it is public.
        noindex: publishedOnTopic(topic).length === 0,
    })
}

/**
 * A topic hub (gurukulhq's /blog/topics/[topic]): the topic's line, then every post and guide on it, newest first,
 * then the other topics. CollectionPage + ItemList (published only) + BreadcrumbList. Site patterns (owner 2026-12-10):
 * the index hero (the topic's name is data - no italic second line), then a band each for posts and guides with
 * two-line section titles and soft cards (white on the ground band, sand on white).
 */
export default async function TopicPage({ params }: { params: Promise<{ topic: string }> }) {
    const { topic } = await params
    if (!isTopicId(topic)) notFound()
    const t = TOPICS[topic]
    const entries = entriesOnTopic(topic)
    if (!entries.length) notFound()
    const posts = entries.filter((e) => e.kind === "blog")
    const guides = entries.filter((e) => e.kind === "guides")
    const others = topicsInUse()
        .map((x) => x.id)
        .filter((id) => id !== topic)
    return (
        <>
            <JsonLd
                data={[
                    collectionPageSchema({
                        name: t.title,
                        description: t.description,
                        path: ROUTES.blogTopic(topic),
                        about: t.title,
                        items: publishedOnTopic(topic).map((e) => ({ name: e.title, path: entryHref(e) })),
                    }),
                    breadcrumbSchema([
                        { name: "Blog", path: ROUTES.blog },
                        { name: "Topics", path: ROUTES.blogTopics },
                        { name: t.title, path: ROUTES.blogTopic(topic) },
                    ]),
                ]}
            />
            <IndexHero
                before={
                    <Breadcrumb
                        items={[
                            { name: "Blog", href: ROUTES.blog },
                            { name: "Topics", href: ROUTES.blogTopics },
                        ]}
                    />
                }
                kicker="Topic"
                title={t.title}
                line={t.description}
            />

            {posts.length ? (
                <Band tone="white" labelledBy="topic-posts" className="border-t-0" innerClassName="py-14 sm:py-16 lg:py-20">
                    <SectionHead kicker="Posts" id="topic-posts" title="Stories on this," second="newest first." />
                    <ul className="mt-10 grid gap-3 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3">
                        {posts.map((e) => (
                            <li key={e.slug} className="min-w-0">
                                <EntryCard entry={e} headingLevel={3} />
                            </li>
                        ))}
                    </ul>
                </Band>
            ) : null}

            {guides.length ? (
                <Band tone={posts.length ? "ground" : "white"} labelledBy="topic-guides" className={posts.length ? undefined : "border-t-0"} innerClassName="py-14 sm:py-16 lg:py-20">
                    <SectionHead kicker="Guides" id="topic-guides" title="Build it yourself," second="step by step." />
                    <ul className="mt-10 grid gap-3 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3">
                        {guides.map((e) => (
                            <li key={e.slug} className="min-w-0">
                                <EntryCard entry={e} headingLevel={3} className={posts.length ? "bg-white" : undefined} />
                            </li>
                        ))}
                    </ul>
                </Band>
            ) : null}

            {others.length ? (
                <section aria-labelledby="other-topics" className="border-t border-boli-line bg-white font-sans">
                    <div className="mx-auto flex w-full max-w-6xl flex-col gap-4 px-4 py-10 sm:flex-row sm:items-center sm:gap-6 sm:px-6 lg:px-10">
                        <h2 id="other-topics" className="shrink-0 text-sm font-[450] text-boli-sky-ink">
                            More topics
                        </h2>
                        <TopicChips topics={others} />
                        <AppLink href={ROUTES.blogTopics} className="cursor-pointer text-sm text-boli-ink underline underline-offset-4 sm:ml-auto sm:shrink-0">
                            All topics
                        </AppLink>
                    </div>
                </section>
            ) : null}
        </>
    )
}
