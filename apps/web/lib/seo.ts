import type { Metadata } from "next"
import { BRAND } from "@repo/boli"
import { SITE } from "@repo/core/site"

/**
 * One builder for every page's metadata (learned from gurukulhq's lib/seo.ts). Why: a page that sets a PARTIAL
 * `openGraph` ({ url }) does not inherit `type`, `siteName` or `locale` from the root layout - Next merges Open Graph
 * per key, so the missing ones vanish and crawlers report "Open Graph incomplete". Routing every page through here
 * guarantees the full og:* and twitter:* set plus a self-referencing ABSOLUTE canonical on NEXT_PUBLIC_SITE_URL.
 *
 * Titles: pass the page's own title; the root layout's template adds " | Boli" (keep `title` under about 55 characters).
 * `absoluteTitle` skips the template (the landing). Descriptions: one line, about 110-160 characters.
 *
 * OG images come from the file convention (`opengraph-image.tsx`). Trap: a page that sets `openGraph` REPLACES the
 * parent's openGraph, images included, so the root card never reached /about, /contact, /docs, /terms or /privacy.
 * And a page's own `openGraph.images` beats even its own segment's file. So: a page whose segment has its own card
 * (OWN_CARD below) sets no images and its file wins; every other page names the root card here.
 * A new `opengraph-image.tsx` adds its route to OWN_CARD in the same edit.
 */
const OWN_CARD: readonly RegExp[] = [
    /^\/$/,
    /^\/(pricing|enterprise|products|kura|jawaf|changelog|models|blog|guides)$/,
    /^\/models\/boli-chat$/,
    /^\/blog\/topics(\/[^/]+)?$/,
    /^\/(blog|guides)\/[^/]+$/,
]

/** The root card (app/opengraph-image.tsx), named for pages without their own. Same size and alt as that file. */
const ROOT_CARD = { url: "/opengraph-image", width: 1200, height: 630, type: "image/png", alt: `${BRAND.name} - ${BRAND.tagline}` }

function cardFor(path: string): { images: (typeof ROOT_CARD)[] } | Record<string, never> {
    const bare = path.split(/[?#]/)[0] || "/"
    return OWN_CARD.some((r) => r.test(bare)) ? {} : { images: [ROOT_CARD] }
}

export type PageMetaInput = {
    title: string
    description: string
    /** Route path beginning with "/" ("/" for the landing). */
    path: string
    absoluteTitle?: boolean
    type?: "website" | "article"
    /** Article only. YYYY-MM-DD. */
    publishedTime?: string
    modifiedTime?: string
    authors?: string[]
    section?: string
    tags?: string[]
    noindex?: boolean
    /** RSS feeds to advertise (<link rel="alternate" type="application/rss+xml">). Site paths. */
    feeds?: readonly { title: string; path: string }[]
}

export function absoluteUrl(path: string): string {
    return path === "/" || path === "" ? SITE.url : `${SITE.url}${path.startsWith("/") ? path : `/${path}`}`
}

export function pageMeta(o: PageMetaInput): Metadata {
    const url = absoluteUrl(o.path)
    const fullTitle = o.absoluteTitle ? o.title : `${o.title} | ${SITE.name}`
    return {
        title: o.absoluteTitle ? { absolute: o.title } : o.title,
        description: o.description,
        alternates: {
            canonical: url,
            ...(o.feeds?.length ? { types: { "application/rss+xml": o.feeds.map((f) => ({ url: absoluteUrl(f.path), title: f.title })) } } : {}),
        },
        openGraph: {
            title: fullTitle,
            description: o.description,
            url,
            siteName: SITE.name,
            locale: "en_US",
            ...cardFor(o.path),
            ...(o.type === "article"
                ? {
                      type: "article" as const,
                      ...(o.publishedTime ? { publishedTime: o.publishedTime } : {}),
                      ...(o.modifiedTime ? { modifiedTime: o.modifiedTime } : {}),
                      ...(o.authors?.length ? { authors: o.authors } : {}),
                      ...(o.section ? { section: o.section } : {}),
                      ...(o.tags?.length ? { tags: o.tags } : {}),
                  }
                : { type: "website" as const }),
        },
        twitter: { card: "summary_large_image", title: fullTitle, description: o.description },
        ...(o.noindex ? { robots: { index: false, follow: true } } : {}),
    }
}
