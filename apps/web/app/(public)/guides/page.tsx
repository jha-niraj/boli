import { DhakaStrip } from "@repo/brand/dhaka-strip"
import { ArrowUpRight } from "lucide-react"
import type { Metadata } from "next"
import { AppLink } from "@repo/ui/components/app-link"
import { API_KEY_PREFIX, BOLI_CHAT } from "@repo/boli"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { Band, SectionHead } from "@/components/public/section"
import { JsonLd } from "@/components/json-ld"
import { entryHref, listGuides, publishedEntries } from "@/lib/content"
import { DOCS_PAGES, ROUTES } from "@/lib/routes"
import { breadcrumbSchema, collectionPageSchema } from "@/lib/schema"
import { API_ORIGIN } from "@/lib/app-links"
import { pageMeta } from "@/lib/seo"
import { EntryCard } from "../blog/_components/entry-card"
import { IndexHero } from "../blog/_components/index-hero"

const DESCRIPTION = "Step-by-step guides for building with Boli's API: your first call in five languages, a Romanized Nepali support bot, and more."

export const metadata: Metadata = pageMeta({ title: "Guides", description: DESCRIPTION, path: ROUTES.guides })

/**
 * Guides: evergreen how-tos (the blog holds dated stories). Site patterns (owner 2026-12-10): the index hero with a
 * drawn call to /v1 on its right, a white band of soft guide cards (pixel covers kept), then the docs for reference on
 * the ground band. Guide titles are data: never given an italic second line.
 */
export default function GuidesIndex() {
    const guides = listGuides()
    return (
        <>
            <JsonLd
                data={[
                    collectionPageSchema({
                        name: "Boli guides",
                        description: DESCRIPTION,
                        path: ROUTES.guides,
                        items: publishedEntries("guides").map((g) => ({ name: g.title, path: entryHref(g) })),
                    }),
                    breadcrumbSchema([{ name: "Guides", path: ROUTES.guides }]),
                ]}
            />
            <IndexHero
                kicker="Guides"
                title="Build something"
                second="people in Nepal will use."
                line={
                    <>
                        Short, complete walkthroughs with code you can copy. For every field and error, the{" "}
                        <AppLink href={ROUTES.docs} className="cursor-pointer text-boli-sky-ink underline underline-offset-4">
                            docs
                        </AppLink>{" "}
                        are the reference.
                    </>
                }
                aside={<CallCard />}
            />

            <Band tone="white" labelledBy="all-guides" className="border-t-0" innerClassName="py-14 sm:py-16 lg:py-20">
                <SectionHead kicker="Every guide" id="all-guides" title="Start to finish," second="with code you can copy." />
                {guides.length ? (
                    <ul className="mt-10 grid gap-3 sm:mt-12 sm:grid-cols-2 lg:grid-cols-3">
                        {guides.map((g) => (
                            <li key={g.slug} className="min-w-0">
                                <EntryCard entry={g} headingLevel={3} />
                            </li>
                        ))}
                    </ul>
                ) : (
                    <p className="mt-10 rounded-[22px] bg-boli-sand px-6 py-10 text-center font-sans text-sm text-boli-muted ring-1 ring-boli-ink/[0.05]">
                        The first guides are on their way. The{" "}
                        <AppLink href={ROUTES.doc("quickstart")} className="cursor-pointer text-boli-sky-ink underline underline-offset-4">
                            quickstart
                        </AppLink>{" "}
                        gets you to a first call today.
                    </p>
                )}
            </Band>

            <Band labelledBy="reference" innerClassName="py-14 sm:py-16 lg:py-20">
                <SectionHead kicker="Reference" id="reference" title="The docs," second="for every field and error." />
                <ul className="mt-10 grid gap-3 sm:mt-12 sm:grid-cols-2 lg:grid-cols-4">
                    {DOCS_PAGES.map((d) => (
                        <li key={d.slug} className="min-w-0">
                            <AppLink
                                href={ROUTES.doc(d.slug)}
                                className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-[22px] bg-white font-sans ring-1 ring-boli-ink/[0.06] transition-[box-shadow] duration-200 hover:shadow-[0_18px_40px_-26px_rgba(20,20,20,0.4)] hover:ring-boli-ink/15 motion-reduce:transition-none"
                            >
                                <DhakaStrip tone="sky" scale={2} />
                                <span className="flex items-center justify-between gap-3 p-5 text-[15px] font-semibold text-boli-ink">
                                    <span className="min-w-0 truncate">{d.title}</span>
                                    <ArrowUpRight
                                        aria-hidden
                                        strokeWidth={1.75}
                                        className="size-4 shrink-0 text-boli-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
                                    />
                                </span>
                            </AppLink>
                        </li>
                    ))}
                </ul>
            </Band>
        </>
    )
}

/**
 * The hero's right column: what a guide ends with - the OpenAI SDK pointed at Boli's /v1 and an answer in Romanized
 * Nepali - drawn as the landing's dark code card plus a chat turn (spans, never controls; the key is only its prefix).
 */
function CallCard() {
    return (
        <div
            role="img"
            aria-label="A Python call to Boli's API with the OpenAI SDK, and an answer in Romanized Nepali"
            className="mx-auto grid w-full max-w-md gap-3 rounded-[22px] bg-boli-sand p-3 font-sans ring-1 ring-boli-ink/[0.05] lg:mx-0 lg:ml-auto"
        >
            <div className="min-w-0 overflow-hidden rounded-[16px] bg-neutral-900 p-4 font-mono text-[12px] leading-6 text-white/80">
                <span className="block truncate">
                    <span className="text-white/45">from</span> openai <span className="text-white/45">import</span> OpenAI
                </span>
                <span className="block truncate">client = OpenAI(</span>
                <span className="block truncate pl-4">
                    base_url=<span className="text-boli-sky-dark">&quot;{API_ORIGIN}/v1&quot;</span>,
                </span>
                <span className="block truncate pl-4">
                    api_key=<span className="text-boli-sky-dark">&quot;{API_KEY_PREFIX}...&quot;</span>)
                </span>
                <span className="mt-2 block truncate">
                    r = client.chat.completions.create(model=<span className="text-boli-sky-dark">&quot;{BOLI_CHAT.id}&quot;</span>, ...)
                </span>
            </div>
            <div className="grid gap-2 rounded-[16px] bg-white p-3 ring-1 ring-boli-line">
                <ChatBubble from="me">mero order kahile aaucha?</ChatBubble>
                <ChatBubble>Tapai ko order bholi beluka samma aaipugcha. Tracking number SMS ma pathaeko cha.</ChatBubble>
            </div>
        </div>
    )
}
