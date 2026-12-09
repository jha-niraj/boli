import { ArrowRight } from "lucide-react"
import { ArtRoot } from "@repo/brand/art/art-root"
import { DhakaStrip } from "@repo/brand/dhaka-strip"
import { KURA } from "@repo/boli"
import { AppFrame, FrameSidebar } from "@/components/public/mocks/app-frame"
import { ChatBubble } from "@/components/public/mocks/chat-bubble"
import { SAMPLE_KURA } from "@/components/public/mocks/sample"
import { SKY_TEXT } from "@/components/public/tokens"
import { KURA_URL } from "@/lib/app-links"

/*
 * The product, right under the hero (owner pick, 2026-12-10, idea block 2): Kura in an app frame answering a request in
 * Romanized Nepali. It is its own band, not part of the hero: inside the first screen the frame would cover the valley
 * and its people. A Dhaka strip makes the seam between the valley and this band (the border of a topi, as on
 * ProductHero), and the frame runs off the bottom of the band so it "stands" on the next section like a window on the
 * ground. A drawing (role="img"), never controls; the one link is the caption's.
 */
export function Showcase() {
    return (
        <section aria-labelledby="showcase-title" className="bg-boli-ground">
            <ArtRoot>
                <DhakaStrip tone="sky" scale={2} />
            </ArtRoot>
            <div className="mx-auto w-full max-w-5xl px-4 pt-12 sm:px-6 sm:pt-16 lg:px-10">
                <div data-reveal="0" className="mb-6 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center text-sm text-boli-text">
                    <h2 id="showcase-title" className="text-sm font-[450] text-boli-ink">
                        {KURA.name}, in the app
                    </h2>
                    <span aria-hidden className="text-boli-muted">
                        -
                    </span>
                    <span>ask the way you would ask a friend</span>
                    <a href={KURA_URL} className={`inline-flex cursor-pointer items-center gap-1 font-[450] underline-offset-4 hover:underline ${SKY_TEXT}`}>
                        Open {KURA.name} <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                    </a>
                </div>
                <AppFrame
                    path="/kura"
                    label={`${KURA.name} answering a request for a 30-minute meeting agenda, asked and answered in Romanized Nepali`}
                    openBottom
                    bodyClassName="grid content-start gap-3 sm:p-8"
                    sidebar={<FrameSidebar heading="Today" items={SAMPLE_KURA.history} active={SAMPLE_KURA.history[0]} />}
                >
                    <ChatBubble from="me">{SAMPLE_KURA.ask}</ChatBubble>
                    <ChatBubble>
                        {SAMPLE_KURA.answer.map((l, i) => (
                            <span key={l} className={i === 0 ? "block" : "block pl-1"}>
                                {l}
                            </span>
                        ))}
                    </ChatBubble>
                    <div className="mt-2 flex min-w-0 items-center justify-between gap-3 rounded-full bg-boli-ground px-4 py-2.5 text-[13px] text-boli-muted ring-1 ring-boli-line">
                        <span className="truncate">Ask in English, Nepali or both</span>
                        <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-boli-ink text-white">
                            <ArrowRight className="size-3.5" />
                        </span>
                    </div>
                </AppFrame>
            </div>
        </section>
    )
}
