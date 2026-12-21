import type { Metadata } from "next"
import { pageMeta } from "@/lib/seo"
import { ArrowRight, ArrowUpRight, Check } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { PillButton } from "@repo/brand/pill-button"
import { DISPLAY } from "@repo/brand/type"
import { PageHero } from "@/components/public/page-hero"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { SAMPLE_KEYS } from "@/components/public/mocks/sample"
import { StepCard } from "@/components/public/mocks/step-card"
import { revealStep, SectionHead } from "@/components/public/section"
import { API_KEY_PREFIX, API_PATHS } from "@repo/boli"
import { DOCS_PAGES, ROUTES } from "@/lib/routes"
import { DocsMobileNav } from "./_components/docs-mobile-nav"
import { API_ORIGIN, SIGNUP_URL } from "@/lib/app-links"
import { ClayHeroArt, HERO_PICTURES } from "@/components/public/clay-slot"

/*
 * /docs (round 4, owner 2026-11-24): a real index instead of a redirect - the docs hero (the developer at a laptop with
 * a terminal), then one card per page. The four pages themselves are unchanged.
 * Site patterns (owner 2026-12-10): two-line titles, the quickstart as three StepCards with small real-UI screens (a
 * masked key, the base URL, a first answer), and the pages as the landing's soft numbered cards. Section titles are a
 * size down from the landing's: they sit in the docs column under a 52px hero.
 */

const DOCS_TITLE = "text-[32px] leading-[1.06] sm:text-[42px] sm:leading-[1.04]"

export const metadata: Metadata = pageMeta({
    title: "Docs",
    description: "Build with the Boli API: a quickstart in five languages, authentication and errors, chat completions, models, prices and limits.",
    path: ROUTES.docs,
})

const BLURB: Record<(typeof DOCS_PAGES)[number]["slug"], string> = {
    quickstart: "Create a key and make your first call with the OpenAI SDK, in cURL, Python, TypeScript, JavaScript or Go.",
    authentication: "Send your key, and what every error code means and how to fix it.",
    chatcompletions: "The request fields, the response, streaming and thinking.",
    models: "Boli's models, prices per 1M tokens in rupees, a worked cost example and the limits.",
}

export default function DocsIndex() {
    const first = DOCS_PAGES[0]
    return (
        <div className="grid gap-10 font-sans">
            <DocsMobileNav current="Overview" />
            <PageHero
                inset
                kicker="Docs"
                title="Build with Boli"
                second="in five minutes."
                line="An OpenAI-compatible API on an open model that reads English, Romanized Nepali and both. Keep your SDK, change the base URL."
                artAspect={`${HERO_PICTURES.docs.w} / ${HERO_PICTURES.docs.h}`}
                art={<ClayHeroArt picture={HERO_PICTURES.docs} />}
            >
                <div className="flex flex-wrap gap-3">
                    <PillButton asChild>
                        <AppLink href={ROUTES.doc(first.slug)}>
                            Start with the {first.title} <ArrowRight aria-hidden />
                        </AppLink>
                    </PillButton>
                    <PillButton asChild variant="secondary">
                        <a href={SIGNUP_URL}>Get an API key</a>
                    </PillButton>
                </div>
            </PageHero>
            <section aria-labelledby="docs-steps-title" className="min-w-0">
                <SectionHead kicker="Quickstart" id="docs-steps-title" title="Three steps" second="to a first answer." titleClassName={DOCS_TITLE} />
                <ol className="mt-8 grid gap-3 md:grid-cols-3">
                    <StepCard reveal={revealStep(0)} n={1} title="Create a key" line="Name it, copy it once, keep it on your server.">
                        <span className="grid w-full max-w-[240px] gap-2">
                            {SAMPLE_KEYS.slice(0, 2).map((k, i) => (
                                <span key={k.name} className="flex min-w-0 items-center justify-between gap-2 rounded-2xl bg-white px-3 py-2 ring-1 ring-boli-line">
                                    <span className="min-w-0">
                                        <span className="block truncate text-xs text-boli-ink">{k.name}</span>
                                        <span className="block truncate font-mono text-[11px] text-boli-muted">{k.key}</span>
                                    </span>
                                    {i === 0 ? (
                                        <span className="inline-flex shrink-0 items-center gap-1 text-xs text-emerald-700">
                                            <Check aria-hidden className="size-3.5" /> Copied
                                        </span>
                                    ) : null}
                                </span>
                            ))}
                        </span>
                    </StepCard>
                    <StepCard reveal={revealStep(1)} n={2} title="Change the base URL" line="Keep the OpenAI SDK you use. Point it at Boli's /v1.">
                        <span className="w-full max-w-[250px] overflow-hidden rounded-2xl bg-neutral-900 p-3 font-mono text-[11px] leading-5 text-white/80">
                            <span className="block truncate">client = OpenAI(</span>
                            <span className="block truncate pl-3">
                                base_url=<span className="text-boli-sky-dark">&quot;{API_ORIGIN}/v1&quot;</span>,
                            </span>
                            <span className="block truncate pl-3">
                                api_key=<span className="text-boli-sky-dark">&quot;{API_KEY_PREFIX}...&quot;</span>)
                            </span>
                        </span>
                    </StepCard>
                    <StepCard reveal={revealStep(2)} n={3} title="Ask the way you type" line="English, Romanized Nepali or both. The answer comes back the same way.">
                        <span className="grid w-full max-w-[250px] gap-2">
                            <span className="truncate font-mono text-xs text-boli-muted">POST {API_PATHS.chatCompletions}</span>
                            <ChatBubble from="me" className="max-w-full">
                                namaste, timi ko hau?
                            </ChatBubble>
                            <ChatBubble className="max-w-full">Ma Boli ho. K maddat garna sakchhu?</ChatBubble>
                        </span>
                    </StepCard>
                </ol>
            </section>

            <section aria-labelledby="docs-pages-title" className="min-w-0">
                <SectionHead kicker="Reference" id="docs-pages-title" title="Every page," second="in the order you need them." titleClassName={DOCS_TITLE} />
                <ol className="mt-8 grid gap-3 sm:grid-cols-2">
                    {DOCS_PAGES.map((p, i) => (
                        <li key={p.slug} data-reveal={revealStep(i)} className="min-w-0">
                            <AppLink
                                href={ROUTES.doc(p.slug)}
                                className="group flex h-full cursor-pointer flex-col gap-2 rounded-[22px] bg-boli-sand p-5 ring-1 ring-boli-ink/[0.05] transition-[box-shadow] duration-200 hover:shadow-[0_18px_40px_-26px_rgba(20,20,20,0.4)] hover:ring-boli-ink/15 motion-reduce:transition-none"
                            >
                                <span className="flex items-center justify-between gap-3">
                                    <span aria-hidden className="inline-flex size-6 items-center justify-center rounded-full bg-boli-ink text-xs text-white">
                                        {i + 1}
                                    </span>
                                    <ArrowUpRight
                                        aria-hidden
                                        strokeWidth={1.75}
                                        className="size-4 text-boli-muted transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 motion-reduce:transition-none"
                                    />
                                </span>
                                <span className="mt-1 text-[22px] leading-tight text-boli-ink" style={DISPLAY.card}>
                                    {p.title}
                                </span>
                                <span className="text-sm leading-6 text-boli-text">{BLURB[p.slug]}</span>
                            </AppLink>
                        </li>
                    ))}
                </ol>
            </section>
        </div>
    )
}
