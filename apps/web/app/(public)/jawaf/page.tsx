import type { Metadata } from "next"
import type { LucideIcon } from "lucide-react"
import type { ReactNode } from "react"
import {
    ArrowRight,
    BedDouble,
    Building2,
    CircleHelp,
    FileText,
    Globe,
    GraduationCap,
    ListChecks,
    MessageCircle,
    MessagesSquare,
    Phone,
    Quote,
    ShoppingBag,
    SquareTerminal,
    Stethoscope,
} from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { cn } from "@repo/ui/lib/utils"
import { HighlightedCodeTabs } from "@repo/brand/code-tabs-server"
import { PillButton } from "@repo/brand/pill-button"
import { QuietBadge } from "@repo/brand/quiet-badge"
import { DISPLAY } from "@repo/brand/type"
import { JAWAF_LIMITS } from "@repo/boli/jawaf"
import { CtaBand } from "@/app/_landing/cta-band"
import { JsonLd } from "@/components/json-ld"
import { FaqSection } from "@/components/public/faq-section"
import { LanguageExchanges } from "@/components/public/language-exchanges"
import { StepCard } from "@/components/public/mocks/step-card"
import { JAWAF_PRICE } from "@/components/public/pricing"
import { DhakaBand, ProductHero } from "@/components/public/product-hero"
import { Band, Kicker, revealStep, SectionHead, SectionTitle, TwoLine } from "@/components/public/section"
import { ClaySlot, type ClayPicture } from "@/components/public/clay-slot"
import { SKY_SOFT_BG, SKY_TEXT, WARM_FADE, WARM_PANEL } from "@/components/public/tokens"
import { API_ORIGIN, DISPLAY_APP_HOST } from "@/lib/app-links"
import { ROUTES } from "@/lib/routes"
import { breadcrumbSchema, faqSchema } from "@/lib/schema"
import { pageMeta } from "@/lib/seo"
import { EXAMPLE_ANSWERS, EXCHANGES, exampleMonth, FOR_WHOM, JAWAF_FAQ, JAWAF_MODEL_EXAMPLE, jawafSamples, PRICE_ROWS } from "./_content"
import {
    Ask,
    HONEST_SCRIPTS,
    InsightsFrame,
    LinkPagePhone,
    NotFoundCard,
    PlaygroundFrame,
    QrPoster,
    Reply,
    ShareFrame,
    StepFacts,
    StepShare,
    StepTest,
    StepWebsite,
    WebsiteBubble,
} from "./_mocks"

/*
 * /jawaf (owner, 2026-11-25, round 2 "show, don't tell"; real-UI pass 2026-12-10, plan
 * plan/web/site/site-redesign-hearagent.md task 5): Jawaf's landing page, built like the site's landing. The full-screen
 * hero keeps the pasal street (the brand moment); then the app itself - the Playground in a frame standing on the next
 * band - the problem as incoming messages, setup as four step cards each with its own small screen, the sources flowing
 * into an answer, Share in a frame above the three ways in and the API, the not-found card in three scripts, the
 * exchanges, who it is for, Insights in a frame, pricing, FAQ and the pilot ask. Every section title is two lines with
 * an italic second line. IN PILOT everywhere: nothing says it has customers or reviews (there are none - "Be one of the
 * first" is the pilot's own ask). No Service JSON-LD while it is a pilot; BreadcrumbList + FAQPage only. Every price and
 * limit is read from @repo/boli/jawaf through ./_content.ts.
 */

export const metadata: Metadata = pageMeta({
    title: "Jawaf - answers for your customers",
    description:
        "Jawaf answers your customers in Nepali, Romanized Nepali and English from your own website, files and prices - and takes a number when it does not know. In pilot.",
    path: ROUTES.jawaf,
})

/** Each message, what it costs the owner today, and the reply Jawaf would give from the owner's own facts. */
const PROBLEMS: readonly { label: string; when: string; quote: string; cost: string; reply: string; chip: string }[] = [
    {
        label: "The same ten questions",
        when: "All day",
        quote: "price kati ho?",
        cost: "You type the same answer again and again, in between the customers standing at your counter.",
        reply: "Kun saman ko price chahiyo? Hamro price list yaha cha.",
        chip: "From: Your facts - Prices",
    },
    {
        label: "After you close",
        when: "11:40 PM",
        quote: "bholi khulla cha?",
        cost: "The question waits until morning. By then they have asked the shop next door.",
        reply: "Bholi bihana 10 baje dekhi khulla cha.",
        chip: "From: Your facts - Hours",
    },
    {
        label: "Typed the way people talk",
        when: "Mixed scripts",
        quote: "delivery huncha ki nai? urgent cha",
        cost: "Half Nepali, half English, spelt any way. A simple search on your website finds nothing.",
        reply: "Huncha, Kathmandu bhitra same day delivery garchhau.",
        chip: "From: Your website - Delivery",
    },
]

/*
 * Picture slots for the thin sections (owner, 2026-12-21). Unset until the clay files exist; each section shows its
 * picture once one is set here. Expected files and aspect are noted beside each.
 */
const PROBLEM_PICTURE: ClayPicture | undefined = { src: "/clay/jawaf-problem.webp", w: 1002, h: 752, alt: "After closing time, a shopkeeper smiles at her phone as customer messages keep arriving" }
const WHO_PICTURE: ClayPicture | undefined = { src: "/clay/jawaf-who.webp", w: 1280, h: 648, alt: "A teacher, a nurse, a shopkeeper and a hotel host, each with a phone, ready for their customers' questions" }

const STEPS: readonly { title: string; line: string; screen: ReactNode }[] = [
    { title: "Paste your website", line: `Jawaf maps it. You pick the pages - up to ${JAWAF_LIMITS.pagesPerBot}.`, screen: <StepWebsite /> },
    { title: "Approve the facts", line: "Prices, hours, policies - drafted for you. Prices only from you.", screen: <StepFacts /> },
    { title: "Test and fix", line: "Ask like a customer. Fix any answer at once. The playground is free.", screen: <StepTest /> },
    { title: "Share it", line: "Link, QR poster, website or API.", screen: <StepShare /> },
]

const SOURCES: readonly { icon: LucideIcon; title: string; meta: string }[] = [
    { icon: Globe, title: "Your website", meta: `Up to ${JAWAF_LIMITS.pagesPerBot} pages, re-read weekly` },
    { icon: FileText, title: "Your files", meta: `PDF, Word, photos - up to ${JAWAF_LIMITS.filesPerBot}` },
    { icon: ListChecks, title: "Your facts and prices", meta: "Always used. Wins over the website." },
    { icon: MessagesSquare, title: "Your questions", meta: "In your words, every way they ask" },
]

const HONEST_POINTS: readonly { icon: LucideIcon; label: string }[] = [
    { icon: CircleHelp, label: "Never guesses a price" },
    { icon: Phone, label: "Takes a number - you get an email" },
    { icon: Quote, label: "Shows where every answer came from" },
]

const WHO_ICON: Record<(typeof FOR_WHOM)[number]["id"], LucideIcon> = {
    education: GraduationCap,
    clinic: Stethoscope,
    shop: ShoppingBag,
    hotel: BedDouble,
    real_estate: Building2,
}

const PILOT: readonly string[] = ["We set it up with you", "Free for the whole pilot", "Your feedback decides what is next"]

/** An icon on a soft tile, the bento cards' small mark. */
function IconTile({ icon: Icon }: { icon: LucideIcon }) {
    return (
        <span className="inline-flex size-10 shrink-0 items-center justify-center rounded-xl bg-white text-boli-ink ring-1 ring-boli-line">
            <Icon aria-hidden strokeWidth={1.6} className="size-[18px]" />
        </span>
    )
}
export default function JawafPage() {
    const samples = jawafSamples(API_ORIGIN)
    return (
        <>
            <JsonLd
                data={[
                    breadcrumbSchema([
                        { name: "Products", path: ROUTES.products },
                        { name: "Jawaf", path: ROUTES.jawaf },
                    ]),
                    faqSchema(JAWAF_FAQ),
                ]}
            />
            <ProductHero
                id="jawaf-hero"
                badge={
                    <>
                        <span aria-hidden className="size-1.5 shrink-0 rounded-full bg-boli-sky" />
                        <span className="truncate">Jawaf - for your business - in pilot</span>
                    </>
                }
                title="Your customers ask."
                second="Jawaf answers."
                line="From your website, files and prices - in Nepali, Romanized Nepali or English, day and night."
                actions={
                    <>
                        <PillButton asChild size="lg">
                            <AppLink href={ROUTES.jawafPilot}>
                                Join the pilot <ArrowRight aria-hidden strokeWidth={1.75} />
                            </AppLink>
                        </PillButton>
                        <PillButton asChild size="lg" variant="secondary" className="border-transparent">
                            {/* An in-page jump, not a navigation: a plain anchor. */}
                            <a href="#how">See how it works</a>
                        </PillButton>
                    </>
                }
                note="Free during the pilot. We set it up with you."
                scene={{
                    wide: { src: "/clay/jawaf-hero-wide.webp", w: 1344, h: 756 },
                    phone: { src: "/clay/jawaf-hero-phone.webp", w: 720, h: 1280 },
                    alt: "A morning street in Kathmandu: a shopkeeper, a clinic receptionist and a tea seller each answer customers on their phones while a schoolgirl walks by with hers",
                    sky: "#d5e5ef",
                    edge: ["#edf1f2", "#cfe1ef"],
                }}
            />

            {/* The product itself: the Playground in a frame, standing on the next band (the landing Showcase pattern). */}
            <section aria-labelledby="jawaf-showcase-title" className="bg-boli-ground">
                <div className="mx-auto w-full max-w-5xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-10">
                    <div data-reveal="0" className="mb-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-sm text-boli-text">
                        <h2 id="jawaf-showcase-title" className="text-sm font-[450] text-boli-ink">
                            Jawaf, in the app
                        </h2>
                        <span aria-hidden className="text-boli-muted">
                            -
                        </span>
                        <span>every answer shows where it came from</span>
                        <AppLink href={ROUTES.jawafPilot} className={cn("inline-flex cursor-pointer items-center gap-1 font-[450] underline-offset-4 hover:underline", SKY_TEXT)}>
                            Join the pilot <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                        </AppLink>
                    </div>
                    <PlaygroundFrame />
                </div>
            </section>

            {/* The problem: three messages, as they arrive. */}
            <Band id="problem" tone="white" labelledBy="problem-title">
                <div className={cn("grid gap-10 lg:gap-14", PROBLEM_PICTURE && "lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-center")}>
                    <div className="min-w-0">
                        <SectionHead
                            align={PROBLEM_PICTURE ? "left" : "center"}
                            kicker="The problem"
                            id="problem-title"
                            title="Your phone"
                            second="never stops asking."
                            lead="Every message is a customer ready to buy. Each one waits for you to be free."
                        />
                        <ClaySlot picture={PROBLEM_PICTURE} className="mt-8" />
                    </div>
                    <ul className={cn("grid gap-3", !PROBLEM_PICTURE && "md:grid-cols-3")}>
                        {PROBLEMS.map((p, i) => (
                            <li key={p.label} data-reveal={revealStep(i)} className="flex min-w-0 flex-col gap-4 rounded-[22px] bg-boli-sand p-5 ring-1 ring-boli-ink/[0.05]">
                                <div aria-hidden className="flex min-w-0 items-center gap-3 rounded-2xl bg-white p-3 shadow-[0_12px_30px_-18px_rgba(20,20,20,0.35)] ring-1 ring-boli-line">
                                    <span className={cn("inline-flex size-9 shrink-0 items-center justify-center rounded-full", SKY_SOFT_BG, SKY_TEXT)}>
                                        <MessageCircle strokeWidth={1.75} className="size-4" />
                                    </span>
                                    <span className="min-w-0 flex-1">
                                        <span className="flex items-baseline justify-between gap-2">
                                            <span className="truncate text-xs text-boli-muted">A customer</span>
                                            <span className="shrink-0 font-mono text-xs text-boli-muted">{p.when}</span>
                                        </span>
                                        <span className="block break-words text-[15px] leading-6 text-boli-ink">{p.quote}</span>
                                    </span>
                                </div>
                                <div className="grid gap-1.5">
                                    <h3 className="text-[15px] font-semibold text-boli-ink">{p.label}</h3>
                                    <p className="text-sm leading-6 text-boli-text">{p.cost}</p>
                                </div>
                                <div className="mt-auto grid min-w-0 gap-1.5 rounded-2xl bg-white p-3 ring-1 ring-boli-line">
                                    <p className="text-xs text-boli-muted">With Jawaf, at once</p>
                                    <Reply chip={p.chip}>{p.reply}</Reply>
                                </div>
                            </li>
                        ))}
                    </ul>
                </div>
            </Band>

            <DhakaBand />

            {/* How it works: four steps, each with its own small screen. */}
            <Band id="how" labelledBy="how-title" className="border-t-0">
                <SectionHead
                    align="center"
                    kicker="How it works"
                    id="how-title"
                    title="Your website to answers,"
                    second="in four steps."
                    lead="No code. During the pilot we do these with you."
                />
                <ol className="mt-12 grid gap-3 sm:mt-14 sm:grid-cols-2 lg:grid-cols-4">
                    {STEPS.map((s, i) => (
                        <StepCard key={s.title} reveal={revealStep(i)} n={i + 1} title={s.title} line={s.line}>
                            {s.screen}
                        </StepCard>
                    ))}
                </ol>
            </Band>

            {/* What it knows: four sources flow into one answer with its source. */}
            <Band id="knows" tone="white" labelledBy="knows-title">
                <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-14">
                    <SectionHead
                        kicker="What it knows"
                        id="knows-title"
                        title="Only what"
                        second="you give it."
                        lead="No internet, no general knowledge. Your facts win when your website disagrees."
                    />
                    <div data-reveal="2" className="grid min-w-0 items-center gap-3 rounded-[22px] bg-boli-sand p-4 ring-1 ring-boli-ink/[0.05] sm:grid-cols-[minmax(0,1fr)_auto_minmax(0,0.9fr)] sm:p-5">
                        <ul className="grid min-w-0 gap-2">
                            {SOURCES.map((s) => {
                                const Icon = s.icon
                                return (
                                    <li key={s.title} className="flex min-w-0 items-center gap-3 rounded-2xl bg-white px-3 py-2.5 ring-1 ring-boli-line">
                                        <Icon aria-hidden strokeWidth={1.6} className="size-[18px] shrink-0 text-boli-ink" />
                                        <div className="min-w-0">
                                            <p className="truncate text-sm text-boli-ink">{s.title}</p>
                                            <p className="truncate text-xs text-boli-muted">{s.meta}</p>
                                        </div>
                                    </li>
                                )
                            })}
                        </ul>
                        <ArrowRight aria-hidden strokeWidth={1.75} className={cn("mx-auto size-5 rotate-90 sm:rotate-0", SKY_TEXT)} />
                        <div className="grid min-w-0 gap-2.5 rounded-2xl bg-white p-4 font-sans shadow-[0_18px_40px_-24px_rgba(20,20,20,0.3)] ring-1 ring-boli-line">
                            <Ask>IELTS class ko fee kati ho?</Ask>
                            <Reply chip="From: Your facts - Prices">IELTS class ko fee Rs 12,000 ho, 2 mahina ko.</Reply>
                        </div>
                    </div>
                </div>
            </Band>

            {/* Ways in: the Share screen, then the link page, the poster, the website bubble - then the API. */}
            <Band id="ways" labelledBy="ways-title">
                <SectionHead
                    align="center"
                    kicker="Ways in"
                    id="ways-title"
                    title="Three ways in,"
                    second="one set of answers."
                    lead="No app and no login for your customers. Everything is on one Share page."
                />
                <div data-reveal="1" className="mx-auto mt-12 max-w-4xl sm:mt-14">
                    <ShareFrame />
                </div>
                <ul className="mt-3 grid gap-3 md:grid-cols-3">
                    <WayCard i={0} title="A link page" detail={`${DISPLAY_APP_HOST}/j/namuna-pasal`}>
                        <LinkPagePhone />
                    </WayCard>
                    <WayCard i={1} title="A QR poster for the counter" detail="Print it A5 - type or hold to speak">
                        <QrPoster />
                    </WayCard>
                    <WayCard i={2} title="A bubble on your website" detail="One <script> tag - your domains only">
                        <WebsiteBubble />
                    </WayCard>
                </ul>
                <div data-reveal="2" className="mt-3 grid gap-6 rounded-[22px] bg-white p-5 ring-1 ring-boli-line sm:p-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:items-center lg:gap-10">
                    <div className="min-w-0">
                        <IconTile icon={SquareTerminal} />
                        <h3 className="mt-4 text-[28px] leading-tight text-boli-ink" style={DISPLAY.h3}>
                            <TwoLine first="Or call it" second="from your code." />
                        </h3>
                        <p className="mt-2 text-sm leading-6 text-boli-text">
                            Same keys, same OpenAI SDKs. Set the model to{" "}
                            <span className="rounded bg-boli-ground px-1.5 py-0.5 font-mono text-[13px] text-boli-ink ring-1 ring-boli-line">{JAWAF_MODEL_EXAMPLE}</span>.
                        </p>
                        <AppLink
                            href={ROUTES.doc("quickstart")}
                            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 text-sm font-[450] text-boli-ink underline decoration-boli-sky-ink/50 decoration-1 underline-offset-4"
                        >
                            API quickstart <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                        </AppLink>
                    </div>
                    <div className="min-w-0">
                        <HighlightedCodeTabs samples={samples} className="min-w-0" bodyViewportClassName="h-[17rem] sm:h-[19rem]" />
                    </div>
                </div>
            </Band>

            <DhakaBand />

            {/* Honesty: what a customer sees when the answer is not there, in three scripts. */}
            <Band id="honesty" tone="white" labelledBy="honesty-title" className="border-t-0">
                <SectionHead
                    align="center"
                    kicker="Honest by design"
                    id="honesty-title"
                    title="If it does not know,"
                    second="it says so."
                    lead="A wrong fee costs more than no answer. So Jawaf stops and takes a number."
                />
                <ul className="mt-12 grid gap-3 sm:mt-14 md:grid-cols-3">
                    {HONEST_SCRIPTS.map((s, i) => (
                        <li key={s} data-reveal={revealStep(i)} className="flex min-w-0">
                            <NotFoundCard script={s} />
                        </li>
                    ))}
                </ul>
                <ul data-reveal="3" className="mt-6 flex flex-wrap justify-center gap-2">
                    {HONEST_POINTS.map((p) => {
                        const Icon = p.icon
                        return (
                            <li key={p.label} className="inline-flex h-10 max-w-full items-center gap-2 rounded-full border border-boli-line bg-boli-ground pl-3 pr-4 text-sm text-boli-ink">
                                <Icon aria-hidden strokeWidth={1.75} className={cn("size-4 shrink-0", SKY_TEXT)} />
                                <span className="truncate">{p.label}</span>
                            </li>
                        )
                    })}
                </ul>
            </Band>

            {/* Languages: the animated exchanges. */}
            <Band id="languages" labelledBy="languages-title">
                <SectionHead
                    kicker="Languages"
                    id="languages-title"
                    title="It answers in the script"
                    second="they wrote in."
                    lead="Devanagari, Romanized, English or the mix. Example answers, shortened."
                />
                <LanguageExchanges items={EXCHANGES} className="mt-12 sm:mt-14" />
            </Band>

            {/* Who it is for: the question each kind of business hears. */}
            <Band id="who" tone="white" labelledBy="who-title">
                <div className={cn("grid gap-10 lg:gap-14", WHO_PICTURE && "lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center")}>
                    <SectionHead
                        kicker="Who it is for"
                        id="who-title"
                        title="Businesses that hear"
                        second="the same questions."
                        lead="If your customers ask before they come in, Jawaf answers that first question for you - the fee, the hours, the price - and you meet them ready to buy."
                    />
                    <ClaySlot picture={WHO_PICTURE} />
                </div>
                <ul className="mt-12 grid gap-3 sm:mt-14 sm:grid-cols-2 lg:grid-cols-5">
                    {FOR_WHOM.map((w, i) => (
                        <li key={w.id} data-reveal={revealStep(i)} className="flex min-w-0 flex-col gap-3 rounded-[22px] bg-boli-sand p-5 ring-1 ring-boli-ink/[0.05]">
                            <IconTile icon={WHO_ICON[w.id]} />
                            <h3 className="text-[15px] font-semibold leading-snug text-boli-ink">{w.label}</h3>
                            <p className="text-xs text-boli-muted">{w.line}</p>
                            <div className="mt-auto grid min-w-0 gap-2 pt-2">
                                <p className="ml-auto w-fit max-w-full break-words rounded-2xl rounded-br-md bg-boli-ink px-3 py-1.5 text-[13px] text-white">{w.ask}</p>
                                <p className="w-fit max-w-full break-words rounded-2xl rounded-bl-md bg-white px-3 py-1.5 text-xs leading-5 text-boli-text ring-1 ring-boli-line">Answered from your {w.line.toLowerCase()}</p>
                            </div>
                        </li>
                    ))}
                </ul>
            </Band>

            {/* Insights: the app's own screen, in a frame. */}
            <Band id="dashboard" labelledBy="dashboard-title">
                <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)] lg:gap-14">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-3">
                            <Kicker>Your dashboard</Kicker>
                            <QuietBadge tone="outline">In pilot</QuietBadge>
                        </div>
                        <SectionTitle id="dashboard-title" second="every number left.">
                            Every question,
                        </SectionTitle>
                        <p data-reveal="2" className="mt-5 max-w-2xl font-sans text-[15px] leading-7 text-boli-text">
                            Conversations, contacts and what people ask most. A question it could not answer gets an answer from you, and Jawaf uses it at once.
                        </p>
                    </div>
                    <div data-reveal="2" className="min-w-0">
                        <InsightsFrame />
                    </div>
                </div>
            </Band>

            <DhakaBand />

            {/* Pricing: one card. */}
            <Band id="pricing" tone="white" labelledBy="pricing-title" className="border-t-0">
                <div className="flex flex-wrap items-center gap-3">
                    <Kicker>Pricing</Kicker>
                    <QuietBadge tone="outline">Planned price</QuietBadge>
                </div>
                <SectionTitle id="pricing-title" second="in rupees.">
                    Pay per answer,
                </SectionTitle>
                <p data-reveal="2" className="mt-5 max-w-2xl font-sans text-[15px] leading-7 text-boli-text">
                    Free during the pilot. From the same credits as the rest of Boli; 1 credit = Rs 1.
                </p>
                <div data-reveal="2" className="mt-12 grid overflow-hidden rounded-[22px] ring-1 ring-boli-line sm:mt-14 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                    <div className="flex min-w-0 flex-col justify-between gap-8 p-6 sm:p-8" style={{ background: WARM_PANEL }}>
                        <div>
                            <p className="text-sm text-boli-text">{JAWAF_PRICE.freeAnswers} free answers a month, then</p>
                            <p className="mt-2 text-[56px] leading-none text-boli-ink sm:text-[72px]" style={DISPLAY.display}>
                                {JAWAF_PRICE.perAnswer}
                            </p>
                            <p className="mt-2 text-sm text-boli-text">an answer</p>
                        </div>
                        <p className="text-sm leading-6 text-boli-ink">
                            {EXAMPLE_ANSWERS.toLocaleString("en-US")} answers in a month = {exampleMonth(EXAMPLE_ANSWERS)}. No subscription; credits never expire.
                        </p>
                    </div>
                    <dl className="grid min-w-0 gap-px bg-boli-line [&>div]:bg-white">
                        {PRICE_ROWS.map((r) => (
                            <div key={r.what} className="grid min-w-0 gap-1 px-5 py-4 sm:px-6">
                                <div className="flex min-w-0 flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                                    <dt className="text-sm text-boli-muted">{r.what}</dt>
                                    <dd className="text-lg leading-snug text-boli-ink" style={DISPLAY.card}>
                                        {r.price}
                                    </dd>
                                </div>
                                <dd className="text-xs leading-5 text-boli-muted">{r.note}</dd>
                            </div>
                        ))}
                    </dl>
                </div>
            </Band>

            <Band id="faq" labelledBy="faq-title">
                <FaqSection
                    items={[...JAWAF_FAQ]}
                    title="Questions about Jawaf,"
                    second="answered plainly."
                    line="What businesses ask before they let it answer their customers."
                    contact={{ label: "Ask us about the pilot", href: ROUTES.jawafPilot }}
                />
            </Band>

            {/* The pilot: the closing ask. No reviews exist yet, so none are shown. */}
            <CtaBand
                id="pilot"
                tone="white"
                title="Be one of the first,"
                second="and shape what comes next."
                line="Jawaf is new. No reviews to show you yet - that is what the pilot is for."
                primary={{ label: "Join the pilot", href: ROUTES.jawafPilot }}
                secondary={{ label: "See all products", href: ROUTES.products }}
            >
                <ol className="mt-6 flex flex-wrap gap-2">
                    {PILOT.map((p, i) => (
                        <li key={p} className="inline-flex h-9 max-w-full items-center gap-2 rounded-full bg-white/80 pl-1.5 pr-4 text-sm text-boli-ink">
                            <span className={cn("inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-white font-mono text-xs", SKY_TEXT)}>{i + 1}</span>
                            <span className="truncate">{p}</span>
                        </li>
                    ))}
                </ol>
            </CtaBand>
        </>
    )
}

function WayCard({ i, title, detail, children }: { i: number; title: string; detail: string; children: ReactNode }) {
    return (
        <li data-reveal={revealStep(i)} className="flex min-w-0 flex-col overflow-hidden rounded-[22px] bg-white ring-1 ring-boli-line">
            <div className={cn("flex flex-1 items-center justify-center px-5 py-8", WARM_FADE)}>
                {children}
            </div>
            <div className="grid gap-1 p-5">
                <h3 className="text-[15px] font-semibold text-boli-ink">{title}</h3>
                <p className="break-words font-mono text-xs leading-5 text-boli-muted">{detail}</p>
            </div>
        </li>
    )
}
