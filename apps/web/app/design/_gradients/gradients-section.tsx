import type { CSSProperties } from "react"
import { MONO, sans, serif } from "../_parts/t1"
import { luminance, TEXTURED_GRADIENTS, textureLayer, type TexturedGradient } from "./gradients"

/*
 * The Gradients tab: the same closing CTA band drawn in each of the twenty textured gradients, so they can be judged as
 * a real section (heading, one line, two pill actions) and not as swatches. Mock-ups: the "buttons" are spans.
 */
export function GradientsSection() {
    return (
        <div className="grid gap-12" style={sans()}>
            <header className="grid gap-4">
                <p className="text-xs text-boli-muted">Gradients - 20 textured CTA strips, 3 Dec 2026</p>
                <h2 className="max-w-3xl text-[44px] leading-[1.04] text-boli-ink sm:text-[56px]" style={serif(340, 144, "-0.04em")}>
                    Textured gradients as a closing CTA
                </h2>
                <p className="max-w-2xl text-[15px] leading-7 text-boli-text">
                    After Damir Sokolovsky&apos;s set of twenty (free to use, per the author). Five stops each, drawn left to right so the words sit on the
                    first stop; the texture is a CSS take on the one named on each card.
                </p>
            </header>
            <div className="grid gap-6">
                {TEXTURED_GRADIENTS.map((g) => <GradientCta key={g.n} g={g} />)}
            </div>
        </div>
    )
}

function GradientCta({ g }: { g: TexturedGradient }) {
    const lightStart = luminance(g.stops[0]) > 0.45
    const ink = lightStart ? "#141414" : "#ffffff"
    const muted = lightStart ? "rgba(20,20,20,0.72)" : "rgba(255,255,255,0.78)"
    const layer = textureLayer(g.texture, lightStart ? "20,20,20" : "255,255,255")
    const ground: CSSProperties = { backgroundImage: `linear-gradient(100deg, ${g.stops[0]} 0%, ${g.stops[1]} 25%, ${g.stops[2]} 50%, ${g.stops[3]} 75%, ${g.stops[4]} 100%)` }
    return (
        <section className="overflow-hidden rounded-[28px] border border-boli-line" aria-label={`${g.name} gradient CTA`}>
            <div className="relative isolate min-h-[260px]" style={ground}>
                <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    style={{
                        backgroundImage: layer.backgroundImage,
                        backgroundSize: layer.backgroundSize,
                        opacity: layer.opacity,
                        mixBlendMode: layer.mixBlendMode,
                        maskImage: "linear-gradient(100deg, transparent 0%, black 35%, black 100%)",
                        WebkitMaskImage: "linear-gradient(100deg, transparent 0%, black 35%, black 100%)",
                    }}
                />
                <div className="relative grid gap-6 px-6 py-10 sm:px-10 sm:py-12 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
                    <div className="grid max-w-xl gap-3">
                        <p className="text-xs tracking-[0.08em]" style={{ color: muted, fontFamily: MONO }}>
                            {String(g.n).padStart(2, "0")} / 20 - {g.name}
                        </p>
                        <h3 className="text-[34px] leading-[1.06] sm:text-[42px]" style={{ ...serif(360, 120, "-0.035em"), color: ink }}>
                            Open AI for Nepal, in your own code
                        </h3>
                        <p className="text-[15px] leading-7" style={{ color: muted }}>
                            100 free credits to start. Chat in Kura or call the API - Nepali, English or both.
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                        <span className="inline-flex h-11 items-center rounded-full px-5 text-sm font-medium" style={{ background: ink, color: lightStart ? "#ffffff" : "#141414" }}>
                            Start free
                        </span>
                        <span className="inline-flex h-11 items-center rounded-full border px-5 text-sm font-medium backdrop-blur-sm" style={{ borderColor: muted, color: ink, background: lightStart ? "rgba(255,255,255,0.35)" : "rgba(0,0,0,0.18)" }}>
                            Read the docs
                        </span>
                    </div>
                </div>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 bg-white px-6 py-3 sm:px-10">
                <span className="text-sm text-boli-ink">{g.name} <span className="text-boli-muted">- {g.texture.replace(/-/g, " ")}, {g.detail}</span></span>
                <span className="flex flex-wrap items-center gap-2" style={{ fontFamily: MONO }}>
                    {g.stops.map((s, i) => (
                        <span key={s + i} className="inline-flex items-center gap-1.5 text-xs text-boli-muted">
                            <span className="size-3 rounded-full border border-boli-line" style={{ background: s }} />
                            {s}
                        </span>
                    ))}
                </span>
            </div>
        </section>
    )
}
