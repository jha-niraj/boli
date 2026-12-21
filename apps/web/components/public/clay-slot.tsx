import { cn } from "@repo/ui/lib/utils"

/** A clay picture a section can show once the file exists (public/clay/*.webp), sized so nothing shifts. */
export type ClayPicture = { src: string; w: number; h: number; alt: string }

/*
 * An optional clay picture beside or above a section's cards (owner, 2026-12-21: thin sections get a picture). Renders
 * nothing until a picture is passed, so a section can carry the slot before the file is made.
 */
export function ClaySlot({ picture, className }: { picture?: ClayPicture; className?: string }) {
    if (!picture) return null
    return (
        // eslint-disable-next-line @next/next/no-img-element -- a static file in public/, sized; the site has no image loader
        <img
            src={picture.src}
            alt={picture.alt}
            width={picture.w}
            height={picture.h}
            loading="lazy"
            decoding="async"
            className={cn("block h-auto w-full rounded-[22px] object-cover", className)}
        />
    )
}

/*
 * A clay picture as an inner page's hero art (About, Contact, Docs, Terms, Privacy - owner, 2026-12-21). It fills
 * PageHero's art box, whose aspect-ratio is the picture's own, so nothing is cropped. Above the fold: eager and high
 * priority, never faded in (the headline is the LCP; this sits beside it).
 */
export function ClayHeroArt({ picture }: { picture: ClayPicture }) {
    return (
        // eslint-disable-next-line @next/next/no-img-element -- a static file in public/, sized; the site has no image loader
        <img
            src={picture.src}
            alt={picture.alt}
            width={picture.w}
            height={picture.h}
            fetchPriority="high"
            decoding="async"
            className="block h-full w-full object-cover"
        />
    )
}

/** The hero pictures, sized as encoded (Gemini's sparkle corner cropped off). */
export const HERO_PICTURES = {
    about: { src: "/clay/about-hero.webp", w: 1130, h: 706, alt: "Three young people at a table by a window over the Kathmandu valley, one at a laptop, one with a phone, one sketching" },
    contact: { src: "/clay/contact-hero.webp", w: 1194, h: 672, alt: "A shopkeeper at her counter smiles at a message on her phone, a red post box with a letter beside her" },
    docs: { src: "/clay/docs-hero.webp", w: 1194, h: 672, alt: "A young developer at a desk by the window writes code on a laptop, a glowing cube beside him" },
    legal: { src: "/clay/legal-hero.webp", w: 1130, h: 706, alt: "A business owner in a dhaka topi reads and signs a short stack of papers at a table by the window" },
} satisfies Record<string, ClayPicture>
