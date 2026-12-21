import type { ReactNode } from "react"
import { ArtRoot } from "@repo/brand/art/art-root"
import { VALLEY_DAY } from "@repo/brand/art/valley/palette"
import { DhakaStrip } from "@repo/brand/dhaka-strip"
import { DISPLAY } from "@repo/brand/type"
import { TwoLine } from "./section"

/*
 * The full-screen hero for landing-type pages (/jawaf, /kura, /products - owner, 2026-11-25: "the hero section should
 * be full screen like the landing page hero"). The landing hero's composition: it slides up under the sticky nav
 * (-mt-16) and fills the first screen; a small pill badge, the Fraunces display headline, one line, the actions; a wide
 * pixel scene along the bottom from sm up (a phone crop below sm) and a Dhaka band on the bottom edge. The ground is the
 * scene's own top sky colour with a soft light glow behind the copy, so copy and art meet without a seam. The headline
 * is the LCP: static, no fade-in, no client JS.
 */
export function ProductHero({
    id,
    badge,
    title,
    second,
    line,
    actions,
    note,
    art,
    artAspect,
    phoneArt,
    phoneAspect,
    scene,
}: {
    id: string
    /** A short status pill above the headline ("In pilot - we set it up with you"). */
    badge: ReactNode
    title: ReactNode
    /** The italic second line of the headline (owner, 2026-12-10); `title` is then the upright first line. */
    second?: ReactNode
    line: ReactNode
    actions: ReactNode
    /** One small line under the actions. */
    note?: ReactNode
    /** The wide pixel scene (sm and up), filling its box; `artAspect` is its CSS aspect-ratio ("200 / 60"). */
    art?: ReactNode
    artAspect?: string
    /** The pixel phone crop (below sm). */
    phoneArt?: ReactNode
    phoneAspect?: string
    /**
     * A clay picture instead of the pixel band (owner, 2026-12-21, plan/web/site/product-pages-clay.md): the landing
     * hero's composition - the picture fills the first screen, anchored to its bottom edge, the words on its empty sky.
     */
    scene?: ClayScene
}) {
    if (scene) return <SceneHero id={id} badge={badge} title={title} second={second} line={line} actions={actions} note={note} scene={scene} />
    const glow = `radial-gradient(ellipse 60% 50% at 50% 34%, ${VALLEY_DAY.sky3} 0%, ${VALLEY_DAY.sky2} 30%, transparent 72%), ${VALLEY_DAY.sky0}`
    return (
        <section aria-labelledby={`${id}-title`} className="relative -mt-16 flex min-h-[100svh] flex-col overflow-hidden" style={{ background: glow }}>
            <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-1 flex-col items-center justify-center px-4 pb-8 pt-24 text-center sm:px-6 sm:pt-28">
                <div className="inline-flex h-7 max-w-full items-center gap-2 truncate rounded-full bg-white/80 px-3 text-xs text-boli-text">{badge}</div>
                <h1 id={`${id}-title`} className="mt-4 text-[48px] leading-[0.98] text-boli-ink sm:mt-5 sm:text-[68px] sm:leading-[0.95] lg:text-[80px]" style={DISPLAY.display}>
                    <TwoLine first={title} second={second} />
                </h1>
                <p className="mt-4 max-w-xl text-base leading-7 text-boli-ink sm:text-lg sm:leading-8">{line}</p>
                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">{actions}</div>
                {note ? <p className="mt-4 text-sm text-boli-ink/75">{note}</p> : null}
            </div>
            <ArtRoot className="pointer-events-none relative hidden w-full shrink-0 sm:block" style={{ aspectRatio: artAspect ?? "200 / 60" }}>
                <div className="absolute inset-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full">{art}</div>
            </ArtRoot>
            <ArtRoot className="pointer-events-none relative w-full shrink-0 sm:hidden" style={{ aspectRatio: phoneAspect ?? "96 / 110" }}>
                <div className="absolute inset-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full">{phoneArt}</div>
            </ArtRoot>
            <DhakaStrip tone="sky" scale={2} />
        </section>
    )
}

export type ClayScene = {
    /** public/ paths of the wide (sm and up) and the phone pictures, and their sizes in pixels. */
    wide: { src: string; w: number; h: number }
    phone: { src: string; w: number; h: number }
    alt: string
    /** The picture's top-row colour: the ground above it on a screen taller than the picture. */
    sky: string
    /** The top row's left and right colours, when they differ from the middle: the ground runs across the same way. */
    edge?: [string, string]
}

function SceneHero({ id, badge, title, second, line, actions, note, scene }: { id: string; badge: ReactNode; title: ReactNode; second?: ReactNode; line: ReactNode; actions: ReactNode; note?: ReactNode; scene: ClayScene }) {
    return (
        <section aria-labelledby={`${id}-title`} className="relative -mt-16 flex min-h-[100svh] flex-col overflow-hidden"
            style={{ background: scene.edge ? `linear-gradient(90deg, ${scene.edge[0]}, ${scene.sky} 50%, ${scene.edge[1]})` : scene.sky }}
        >
            <picture>
                <source media="(min-width: 640px)" srcSet={scene.wide.src} width={scene.wide.w} height={scene.wide.h} />
                {/* eslint-disable-next-line @next/next/no-img-element -- a static file in public/, sized; the site has no image loader */}
                <img
                    src={scene.phone.src}
                    alt={scene.alt}
                    width={scene.phone.w}
                    height={scene.phone.h}
                    fetchPriority="high"
                    decoding="async"
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_100%] sm:inset-auto sm:bottom-0 sm:left-0 sm:h-auto sm:[mask-image:linear-gradient(to_bottom,transparent,black_14%)]"
                />
            </picture>
            {/* A soft haze of the sky behind the words, so a roof line under the last line never fights the text. */}
            <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-[80svh]"
                style={{ background: `radial-gradient(ellipse 50% 58% at 50% 32%, ${scene.sky}f2 0%, ${scene.sky}b3 50%, transparent 78%)` }}
            />
            <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col items-center px-4 pt-[6.5rem] text-center sm:px-6 sm:pt-28 lg:pt-32 [@media(min-width:640px)_and_(max-height:880px)]:pt-[5.5rem]">
                <div className="inline-flex h-7 max-w-full items-center gap-2 truncate rounded-full bg-white/80 px-3 text-xs text-boli-text">{badge}</div>
                <h1 id={`${id}-title`} className="mt-4 text-[42px] leading-[1.0] text-boli-ink sm:mt-5 sm:text-[60px] sm:leading-[0.98] lg:text-[72px] [@media(min-width:640px)_and_(max-height:880px)]:mt-4 [@media(min-width:640px)_and_(max-height:880px)]:text-[58px]!" style={DISPLAY.display}>
                    <TwoLine first={title} second={second} />
                </h1>
                <p className="mt-4 max-w-xl text-base leading-7 text-boli-ink sm:mt-5 sm:text-lg sm:leading-8 [@media(min-width:640px)_and_(max-height:880px)]:mt-3">{line}</p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-3 sm:mt-6 [@media(min-width:640px)_and_(max-height:880px)]:mt-4">{actions}</div>
                {note ? <p className="mt-4 rounded-full bg-white/75 [@media(min-width:640px)_and_(max-height:880px)]:mt-3 px-3 py-1 text-sm text-boli-ink">{note}</p> : null}
            </div>
        </section>
    )
}

/** A Dhaka band between two big sections, like the border of a topi. */
export function DhakaBand() {
    return (
        <ArtRoot className="border-t border-boli-line">
            <DhakaStrip tone="sky" scale={1.5} />
        </ArtRoot>
    )
}
