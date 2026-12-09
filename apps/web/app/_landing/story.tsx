import { MessageSquare } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { API_KEY_PREFIX, BOLI_CHAT, WELCOME_CREDITS } from "@repo/boli"
import { BentoCard } from "@/components/public/mocks/bento-card"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { PixelMonth } from "@/components/public/mocks/pixel-month"
import { SAMPLE_JAWAF } from "@/components/public/mocks/sample"
import { Band, revealStep, SectionHead } from "@/components/public/section"

/*
 * Why Boli, right after the product frame (owner pick, 2026-12-10, idea block 3): a bento of small real-UI pieces - how
 * it reads mixed scripts, the price, the drop-in API, the named open model, a month of use, and Jawaf (in pilot). It
 * replaced the four self-drawing pixel story panels, which move to /about (components/public/story-panels.tsx stays).
 * Every price and model fact is read from @repo/boli; the chats are illustrative.
 */

const JAWAF_ROWS: readonly { q: string; answered: boolean }[] = [
    { q: "Do you deliver outside Kathmandu?", answered: true },
    { q: "Esko price kati ho?", answered: true },
    { q: "Saturday khulcha?", answered: false },
]

export function Story() {
    const price = BOLI_CHAT.pricePerMillion
    return (
        <Band id="why" tone="white" labelledBy="why-title">
            <SectionHead
                align="center"
                kicker="Why Boli"
                id="why-title"
                title="AI that speaks"
                second="the way Nepal types."
                lead="Romanized Nepali, English, both in one line - on an open model you can simply call."
            />
            <div className="mt-12 grid gap-3 sm:mt-14 md:grid-cols-6">
                <BentoCard
                    reveal={revealStep(0)}
                    className="md:col-span-4"
                    title="It reads how you actually type"
                    line="Romanized Nepali, Devanagari, English, or all three in one line. No switching modes."
                >
                    <div className="grid w-full max-w-md gap-2">
                        <ChatBubble from="me">yo invoice ko total kati ho? VAT include cha?</ChatBubble>
                        <ChatBubble>Total Rs 11,300 ho - VAT 13% (Rs 1,300) include cha.</ChatBubble>
                    </div>
                    <div className="mt-3 flex flex-wrap justify-center gap-2">
                        {BOLI_CHAT.languages.map((l, i) => (
                            <span
                                key={l}
                                className={cn("rounded-full bg-white px-3 py-1 text-xs", i === 1 ? "text-boli-ink ring-2 ring-boli-ink" : "text-boli-text ring-1 ring-boli-line")}
                            >
                                {l}
                            </span>
                        ))}
                    </div>
                </BentoCard>
                <BentoCard reveal={revealStep(1)} className="md:col-span-2" title="Priced in rupees" line={`Pay with eSewa or Khalti. ${WELCOME_CREDITS} credits free to start.`}>
                    <div className="grid w-full max-w-[220px] gap-2 rounded-2xl bg-white p-4 ring-1 ring-boli-line">
                        <span className="text-xs text-boli-muted">{BOLI_CHAT.id} per 1M tokens</span>
                        <PriceRow k="Input" v={`Rs ${price.input}`} />
                        <PriceRow k="Output" v={`Rs ${price.output}`} />
                    </div>
                </BentoCard>
                <BentoCard reveal={revealStep(0)} className="md:col-span-2" title="Drop-in OpenAI API" line="Change the base URL and the key. Your SDK, your code, unchanged.">
                    <div className="w-full max-w-[260px] overflow-hidden rounded-2xl bg-neutral-900 p-4 font-mono text-[11px] leading-5 text-white/80">
                        <span className="block truncate">
                            <span className="text-white/45">from</span> openai <span className="text-white/45">import</span> OpenAI
                        </span>
                        <span className="block truncate">client = OpenAI(</span>
                        <span className="block truncate pl-4">
                            base_url=<span className="text-boli-sky-dark">&quot;.../v1&quot;</span>,
                        </span>
                        <span className="block truncate pl-4">
                            api_key=<span className="text-boli-sky-dark">&quot;{API_KEY_PREFIX}...&quot;</span>)
                        </span>
                    </div>
                </BentoCard>
                <BentoCard reveal={revealStep(1)} className="md:col-span-2" title="Open weights, named" line="You always know which model answered - and you could run it yourself.">
                    <div className="grid w-full max-w-[240px] gap-1.5 rounded-2xl bg-white p-4 ring-1 ring-boli-line">
                        <span className="flex items-center justify-between gap-2">
                            <span className="truncate font-mono text-sm text-boli-ink">{BOLI_CHAT.id}</span>
                            <span className="inline-flex shrink-0 items-center gap-1 text-xs text-emerald-700">
                                <span className="size-1.5 rounded-full bg-emerald-500" />
                                Live
                            </span>
                        </span>
                        <FactRow k="Base" v={BOLI_CHAT.label} />
                        <FactRow k="Licence" v={BOLI_CHAT.licence} />
                        <FactRow k="Context" v={`${BOLI_CHAT.contextTokens.toLocaleString("en-US")} tokens`} />
                    </div>
                </BentoCard>
                <BentoCard reveal={revealStep(2)} className="md:col-span-2" tone="dark" title="Your month in pixels" line="Tokens and credits, day by day. The pixel look, used for data.">
                    <PixelMonth />
                </BentoCard>
                <BentoCard
                    reveal={revealStep(0)}
                    className="md:col-span-3"
                    title="Jawaf answers on your website"
                    line="In pilot: give it your link, it reads your site, and a chat bubble answers your customers."
                >
                    <div className="relative h-[150px] w-full max-w-sm rounded-2xl bg-white ring-1 ring-boli-line">
                        <div className="absolute bottom-14 right-3 w-56 max-w-[calc(100%-1.5rem)] rounded-2xl bg-white p-3 text-[13px] shadow-[0_12px_30px_-12px_rgba(20,20,20,0.35)] ring-1 ring-boli-line">
                            <span className="block truncate text-xs text-boli-muted">{SAMPLE_JAWAF.business}</span>
                            <span className="mt-1 block text-boli-ink">Admission khulla cha? Fee kati ho?</span>
                        </div>
                        <span className="absolute bottom-3 right-3 inline-flex size-10 items-center justify-center rounded-full bg-boli-ink text-white">
                            <MessageSquare className="size-4" />
                        </span>
                    </div>
                </BentoCard>
                <BentoCard
                    reveal={revealStep(1)}
                    className="md:col-span-3"
                    title="Every answer from your own words"
                    line="Visitors get answers from your pages and facts, and you see what they asked."
                >
                    <div className="grid w-full max-w-sm gap-2">
                        {JAWAF_ROWS.map((r) => (
                            <span key={r.q} className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-[13px] ring-1 ring-boli-line">
                                <span className="min-w-0 truncate text-boli-ink">{r.q}</span>
                                <span className={cn("shrink-0 text-xs", r.answered ? "text-emerald-700" : "text-boli-sky-ink")}>{r.answered ? "Answered" : "Add an answer"}</span>
                            </span>
                        ))}
                    </div>
                </BentoCard>
            </div>
        </Band>
    )
}

function PriceRow({ k, v }: { k: string; v: string }) {
    return (
        <span className="flex items-baseline justify-between gap-2">
            <span className="text-sm text-boli-text">{k}</span>
            <span className="font-serif text-2xl tabular-nums text-boli-ink">{v}</span>
        </span>
    )
}

function FactRow({ k, v }: { k: string; v: string }) {
    return (
        <span className="flex min-w-0 justify-between gap-3 text-xs">
            <span className="shrink-0 text-boli-muted">{k}</span>
            <span className="min-w-0 truncate text-boli-text">{v}</span>
        </span>
    )
}
