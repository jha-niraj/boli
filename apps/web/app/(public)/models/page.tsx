import type { Metadata } from "next"
import type { ReactNode } from "react"
import { ArrowRight, FileText } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { cn } from "@repo/ui/lib/utils"
import { ArtRoot } from "@repo/brand/art/art-root"
import { PixelCover, type CoverId } from "@repo/brand/art/covers/cover"
import { HighlightedCodeTabs } from "@repo/brand/code-tabs-server"
import { PillButton } from "@repo/brand/pill-button"
import { QuietBadge } from "@repo/brand/quiet-badge"
import { BOLI_CHAT, KURA, WELCOME_CREDITS } from "@repo/boli"
import { buildSamples } from "@repo/boli/code-samples"
import { CtaBand } from "@/app/_landing/cta-band"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { Band, revealStep, SectionHead } from "@/components/public/section"
import { JsonLd } from "@/components/json-ld"
import { API_ORIGIN, KEYS_URL, KURA_URL } from "@/lib/app-links"
import { ROUTES } from "@/lib/routes"
import { breadcrumbSchema, collectionPageSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { ChatFrame } from "./_components/chat-frame"
import { ModelCard } from "./_components/model-card"
import { ModelHero } from "./_components/model-hero"

const DESCRIPTION = `Boli's open models: ${BOLI_CHAT.id} (${BOLI_CHAT.label}) for chat in Nepali, Romanized Nepali and English today; document reading and speech soon.`

export const metadata: Metadata = pageMeta({ title: "Models", description: DESCRIPTION, path: ROUTES.models })

type Card = { id: "chat" | "kagaj" | "swar"; name: string; stage: "Live" | "Later"; line: string; facts: string[]; href?: string; art: CoverId }

const CARDS: readonly Card[] = [
    {
        id: "chat",
        name: BOLI_CHAT.id,
        stage: "Live",
        line: BOLI_CHAT.blurb,
        facts: [BOLI_CHAT.label, `${BOLI_CHAT.licence}, open weights`, `${BOLI_CHAT.contextTokens.toLocaleString("en-US")} tokens of context`, `Rs ${BOLI_CHAT.pricePerMillion.input} in / Rs ${BOLI_CHAT.pricePerMillion.output} out per 1M tokens`],
        href: ROUTES.model(BOLI_CHAT.id),
        art: "aboutBench",
    },
    {
        id: "kagaj",
        name: "Kagaj - documents",
        stage: "Later",
        line: "Read images and PDFs in Nepali, English or both - a scanned bill or a notice becomes text, or fields as JSON.",
        facts: ["Tested on receipts, invoices, forms and Nepali government pages", "Printed, scanned and photographed", "Open models only"],
        art: "bill",
    },
    {
        id: "swar",
        name: "Swar - speech",
        stage: "Later",
        line: "Talk in Nepali and get text back; hear answers read aloud in a Nepali voice.",
        facts: ["Speech to text", "Text to speech", "Open models only"],
        art: "keyboard",
    },
]

const ROADMAP: readonly { stage: string; title: string; line: string; now?: boolean }[] = [
    { stage: "Now", title: "Chat", line: `${KURA.name} and the chat completions API on ${BOLI_CHAT.id}, an open model that reads Romanized Nepali.`, now: true },
    { stage: "Later", title: "Kagaj - documents", line: "Read images and PDFs in Nepali, English or both - a scanned bill becomes text, or fields as JSON." },
    { stage: "Later", title: "Swar - speech", line: "Talk in Nepali and get text back; hear answers read aloud in a Nepali voice." },
    { stage: "Later", title: "Fine-tuning and hosting", line: "Your data, an open model tuned on it, and Boli running it for you." },
]

/** Bar heights (percent) for Swar's waveform drawing. Deterministic so server and browser agree. */
const WAVE: readonly number[] = Array.from({ length: 28 }, (_, i) => 18 + ((i * 37 + 11) % 70))

/*
 * Models (plan/web/site/site-redesign-hearagent.md task 6, owner 2026-12-10: the landing's patterns on every page):
 * hero with the boli-chat model card -> the three models as soft cards, each with a small real-UI drawing (a chat, a
 * page turning into fields, a voice turning into text) and the pixel cover as a corner accent -> the same model in
 * Kura and in code -> the roadmap (#roadmap, linked from the nav) as four cards -> the ask. Every model fact and price
 * from @repo/boli; Kagaj and Swar say only what this page has always said. Bands: ground (hero), white, ground, white,
 * ground (CTA).
 */
export default function ModelsPage() {
    const samples = buildSamples({ baseUrl: API_ORIGIN })
    return (
        <>
            <JsonLd
                data={[
                    // Only models with a page (live ones); "Later" cards are roadmap, not offerings.
                    collectionPageSchema({
                        name: "Boli models",
                        description: DESCRIPTION,
                        path: ROUTES.models,
                        items: CARDS.flatMap((c) => (c.href ? [{ name: c.name, path: c.href }] : [])),
                    }),
                    breadcrumbSchema([{ name: "Models", path: ROUTES.models }]),
                ]}
            />

            <ModelHero
                kicker="Models"
                title="Open models,"
                second="one at a time."
                line="Every model Boli runs is open weights you could run yourself. We add one only when it works on how people in Nepal actually write."
                actions={
                    <>
                        <PillButton asChild size="lg">
                            <AppLink href={ROUTES.model(BOLI_CHAT.id)}>
                                See {BOLI_CHAT.id} <ArrowRight aria-hidden />
                            </AppLink>
                        </PillButton>
                        <PillButton asChild size="lg" variant="secondary">
                            <a href={KEYS_URL}>Get API key</a>
                        </PillButton>
                    </>
                }
                note={`${WELCOME_CREDITS} free credits when you verify your email.`}
                aside={<ModelCard className="mx-auto max-w-lg lg:mr-0" />}
            />

            <Band id="lineup" tone="white" labelledBy="lineup-title">
                <SectionHead
                    align="center"
                    kicker="The models"
                    id="lineup-title"
                    title="One live today,"
                    second="two on the way."
                    lead="Chat runs now. Documents and speech get a page here when they pass our own tests on real Nepali input."
                />
                <ul className="mt-12 grid gap-3 sm:mt-14 lg:grid-cols-3">
                    {CARDS.map((c, i) => (
                        <li key={c.id} data-reveal={revealStep(i)} className="min-w-0">
                            <LineupCard card={c}>{c.id === "chat" ? <ChatDrawing /> : c.id === "kagaj" ? <KagajDrawing /> : <SwarDrawing />}</LineupCard>
                        </li>
                    ))}
                </ul>
            </Band>

            <Band id="try" labelledBy="try-title" innerClassName="grid gap-10 lg:grid-cols-2 lg:gap-12">
                <div className="min-w-0 lg:col-span-2">
                    <SectionHead
                        kicker={`${BOLI_CHAT.id}, today`}
                        id="try-title"
                        title={`Ask in ${KURA.name},`}
                        second="or call it from your code."
                        lead="The same model behind both. It answers in the script you wrote in, and the API speaks the OpenAI format."
                    />
                </div>
                {/* Both columns stretch to the row; the code fills its column (absolute on lg) so it ends where the chat frame ends. */}
                <div data-reveal="2" className="flex min-w-0 flex-col gap-4">
                    <ChatFrame />
                    <a href={KURA_URL} className="inline-flex cursor-pointer items-center gap-1 self-start text-sm font-[450] text-boli-sky-ink underline-offset-4 hover:underline">
                        Try in {KURA.name} <ArrowRight aria-hidden className="size-3.5" />
                    </a>
                </div>
                <div data-reveal="3" className="flex min-w-0 flex-col gap-4">
                    <div className="relative h-[22rem] min-w-0 sm:h-[26rem] lg:h-auto lg:flex-1">
                        <HighlightedCodeTabs samples={samples} fill className="absolute inset-0 min-w-0 rounded-[22px]" />
                    </div>
                    <AppLink href={ROUTES.doc("quickstart")} className="inline-flex cursor-pointer items-center gap-1 self-start text-sm font-[450] text-boli-sky-ink underline-offset-4 hover:underline">
                        Read the quickstart <ArrowRight aria-hidden className="size-3.5" />
                    </AppLink>
                </div>
            </Band>

            <Band id="roadmap" tone="white" labelledBy="roadmap-title">
                <SectionHead
                    kicker="Roadmap"
                    id="roadmap-title"
                    title="Chat first,"
                    second="then the rest of how Nepal talks."
                    lead="No dates until a model passes our own tests on real Nepali input. What is next is already being measured."
                />
                <ol className="mt-12 grid gap-3 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
                    {ROADMAP.map((r, i) => (
                        <li
                            key={r.title}
                            data-reveal={revealStep(i)}
                            className={cn("flex min-w-0 flex-col rounded-[22px] p-5 ring-1", r.now ? "bg-boli-sky-wash ring-boli-sky-ink/25" : "bg-boli-sand ring-boli-ink/[0.05]")}
                        >
                            <span className="flex items-center justify-between gap-2">
                                <span aria-hidden className="text-xs tabular-nums text-boli-muted">
                                    {String(i + 1).padStart(2, "0")}
                                </span>
                                <QuietBadge tone={r.now ? "live" : "outline"}>{r.stage}</QuietBadge>
                            </span>
                            <h3 className="mt-6 text-[15px] font-semibold text-boli-ink">{r.title}</h3>
                            <p className="mt-1 text-sm leading-6 text-boli-text">{r.line}</p>
                        </li>
                    ))}
                </ol>
                <p className="mt-6 text-sm text-boli-muted">
                    How we test document reading:{" "}
                    <AppLink href={ROUTES.blog} className="cursor-pointer text-boli-sky-ink underline underline-offset-4">
                        read the research notes on the blog
                    </AppLink>
                    .
                </p>
            </Band>

            <CtaBand
                title={`Try ${BOLI_CHAT.id}`}
                second="in your own words."
                line={`${WELCOME_CREDITS} free credits when you verify your email, then Rs ${BOLI_CHAT.pricePerMillion.input} in and Rs ${BOLI_CHAT.pricePerMillion.output} out per 1M tokens.`}
                primary={{ label: `Try in ${KURA.name}`, href: KURA_URL }}
                secondary={{ label: "Get API key", href: KEYS_URL }}
            />
        </>
    )
}

/** One model in the lineup: a drawing on a soft panel, then the name with its pixel cover as a small accent, the stage, a line and the facts. */
function LineupCard({ card: c, children }: { card: Card; children: ReactNode }) {
    const live = c.stage === "Live"
    const body = (
        <>
            <div aria-hidden className="flex h-[190px] min-w-0 items-center justify-center rounded-[16px] bg-boli-ground/70 px-4 ring-1 ring-boli-line">
                {children}
            </div>
            <div className="flex flex-1 flex-col px-2 pb-2 pt-4">
                <div className="flex min-w-0 items-center gap-3">
                    <ArtRoot className={cn("w-12 shrink-0 overflow-hidden rounded-lg ring-1 ring-boli-line", !live && "opacity-80 saturate-[0.85]")}>
                        <div aria-hidden className="relative w-full" style={{ aspectRatio: "96 / 60" }}>
                            <div className="absolute inset-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full">
                                <PixelCover id={c.art} />
                            </div>
                        </div>
                    </ArtRoot>
                    <h3 className={cn("min-w-0 flex-1 truncate text-boli-ink", live ? "font-mono text-base" : "text-[15px] font-semibold")}>{c.name}</h3>
                    <QuietBadge tone={live ? "live" : "neutral"}>{c.stage}</QuietBadge>
                </div>
                <p className="mt-3 text-sm leading-6 text-boli-text">{c.line}</p>
                <ul className="mt-4 grid gap-1.5 border-t border-boli-line pt-3 text-[13px] text-boli-muted">
                    {c.facts.map((f) => (
                        <li key={f}>{f}</li>
                    ))}
                </ul>
                {c.href ? (
                    <span className="mt-5 inline-flex items-center gap-2 text-sm font-[450] text-boli-ink">
                        See the model <ArrowRight className="h-4 w-4" aria-hidden />
                    </span>
                ) : null}
            </div>
        </>
    )
    const frame = "flex h-full min-w-0 flex-col rounded-[22px] bg-boli-sand p-3 ring-1 ring-boli-ink/[0.05]"
    return c.href ? (
        <AppLink href={c.href} className={cn(frame, "cursor-pointer transition-shadow hover:ring-boli-ink/20")}>
            {body}
        </AppLink>
    ) : (
        <div className={frame}>{body}</div>
    )
}

/** boli-chat: one turn in Romanized Nepali, answered in the same script. */
function ChatDrawing() {
    return (
        <div className="grid w-full max-w-xs gap-2">
            <ChatBubble from="me" className="text-[13px]">
                mero exam sakiyo, aba k garne?
            </ChatBubble>
            <ChatBubble className="text-[13px]">Badhai cha! Aaja ek din aaram gara.</ChatBubble>
        </div>
    )
}

/** Kagaj: a page on the left, its fields as JSON on the right (keys only - nothing read from a real document). */
function KagajDrawing() {
    return (
        <div className="flex w-full max-w-xs items-center gap-3">
            <div className="grid w-24 shrink-0 gap-1.5 rounded-lg bg-white p-3 ring-1 ring-boli-line">
                <FileText className="size-4 text-boli-muted" />
                {[100, 80, 92, 60, 86].map((w, i) => (
                    <span key={i} className="h-1.5 rounded-full bg-boli-line" style={{ width: `${w}%` }} />
                ))}
            </div>
            <ArrowRight className="size-4 shrink-0 text-boli-muted" />
            <div className="min-w-0 flex-1 overflow-hidden rounded-lg bg-neutral-900 p-3 font-mono text-[11px] leading-5 text-white/80">
                <span className="block">{"{"}</span>
                <span className="block truncate pl-3">
                    <span className="text-boli-sky-dark">&quot;title&quot;</span>: ...,
                </span>
                <span className="block truncate pl-3">
                    <span className="text-boli-sky-dark">&quot;date&quot;</span>: ...,
                </span>
                <span className="block truncate pl-3">
                    <span className="text-boli-sky-dark">&quot;text&quot;</span>: ...
                </span>
                <span className="block">{"}"}</span>
            </div>
        </div>
    )
}

/** Swar: a voice note as a waveform, and the words it becomes. */
function SwarDrawing() {
    return (
        <div className="grid w-full max-w-xs gap-3">
            <div className="flex h-12 items-center gap-[3px] rounded-full bg-white px-4 ring-1 ring-boli-line">
                {WAVE.map((h, i) => (
                    <span key={i} className="w-[3px] flex-1 rounded-full bg-boli-ink/70" style={{ height: `${h}%` }} />
                ))}
            </div>
            <span className="rounded-xl bg-white px-3 py-2 text-[13px] text-boli-ink ring-1 ring-boli-line">bholi ko meeting kati baje ho?</span>
        </div>
    )
}
