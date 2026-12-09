import type { Metadata } from "next"
import { ArrowRight } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { DISPLAY } from "@repo/brand/type"
import { Band, SectionHead } from "@/components/public/section"
import { Breadcrumb } from "@/components/content/breadcrumb"
import { JsonLd } from "@/components/json-ld"
import { publishedTopics, topicsInUse } from "@/lib/content"
import { BLOG_FEED } from "@/lib/feed"
import { ROUTES } from "@/lib/routes"
import { breadcrumbSchema, collectionPageSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { TOPICS } from "@/content/topics"
import { IndexHero } from "../_components/index-hero"

const TITLE = "Topics"
const DESCRIPTION = "Boli's posts and guides by subject: Romanized Nepali, building with the API, open models, document intelligence and Kura."

// noindex until a topic has something published (in development every topic on the page is drafts only).
export const metadata: Metadata = pageMeta({ title: `${TITLE} - Blog`, description: DESCRIPTION, path: ROUTES.blogTopics, feeds: [BLOG_FEED], noindex: publishedTopics().length === 0 })

/**
 * Every topic that has something on it, with its line and a count, as soft cards on a white band under the index hero
 * (site patterns, owner 2026-12-10). Each card is one link to its hub; the topic names are data (no second line).
 */
export default function TopicsIndex() {
    const topics = topicsInUse()
    const published = publishedTopics()
    return (
        <>
            <JsonLd
                data={[
                    collectionPageSchema({
                        name: `${TITLE} - Boli blog`,
                        description: DESCRIPTION,
                        path: ROUTES.blogTopics,
                        items: published.map((id) => ({ name: TOPICS[id].title, path: ROUTES.blogTopic(id) })),
                    }),
                    breadcrumbSchema([
                        { name: "Blog", path: ROUTES.blog },
                        { name: TITLE, path: ROUTES.blogTopics },
                    ]),
                ]}
            />
            <IndexHero
                before={<Breadcrumb items={[{ name: "Blog", href: ROUTES.blog }]} />}
                kicker="Topics"
                title="Read by subject,"
                second="one topic at a time."
                line={DESCRIPTION}
            />

            <Band tone="white" labelledBy="topics-title" className="border-t-0" innerClassName="py-14 sm:py-16 lg:py-20">
                <SectionHead kicker="Every topic" id="topics-title" title="Pick a thread" second="and follow it through." className="mb-10 sm:mb-12" />
                {topics.length ? (
                    <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                        {topics.map((t) => (
                            <li key={t.id} className="min-w-0">
                                <AppLink
                                    href={ROUTES.blogTopic(t.id)}
                                    className="group flex h-full cursor-pointer flex-col rounded-[22px] bg-boli-sand p-6 font-sans ring-1 ring-boli-ink/[0.05] transition-[box-shadow] duration-200 hover:shadow-[0_18px_40px_-26px_rgba(20,20,20,0.4)] hover:ring-boli-ink/15 motion-reduce:transition-none"
                                >
                                    <span className="text-xs text-boli-muted">
                                        {t.count} {t.count === 1 ? "piece" : "pieces"}
                                    </span>
                                    <h3 className="mt-2 text-2xl leading-tight text-boli-ink" style={DISPLAY.card}>
                                        {t.title}
                                    </h3>
                                    <p className="mt-2 flex-1 text-sm leading-6 text-boli-text">{t.description}</p>
                                    <span className="mt-5 inline-flex items-center gap-2 text-sm font-[450] text-boli-ink">
                                        Read the topic <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 motion-reduce:transition-none" aria-hidden />
                                    </span>
                                </AppLink>
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="rounded-[22px] bg-boli-sand px-6 py-10 text-center font-sans text-sm text-boli-muted ring-1 ring-boli-ink/[0.05]">
                        Nothing published yet. The{" "}
                        <AppLink href={ROUTES.changelog} className="cursor-pointer text-boli-sky-ink underline underline-offset-4">
                            changelog
                        </AppLink>{" "}
                        has every change as it ships.
                    </p>
                )}
            </Band>
        </>
    )
}
