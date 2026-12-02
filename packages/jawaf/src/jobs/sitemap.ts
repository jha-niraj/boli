import { urlKey } from "../text"

/**
 * The site's own sitemap, read for the automatic re-read (next-fixes "Re-reads" decision, 2026-12-03): a plain fetch
 * (free - no Firecrawl credit) of robots.txt's `Sitemap:` lines, else /sitemap.xml, one level of sitemap index, and the
 * `<lastmod>` of each `<url>`. The re-read then skips a page whose lastmod is not newer than its last read.
 *
 * Best effort: any failure (no sitemap, a timeout, odd XML) returns an empty map, and every page is read as before.
 */

const FETCH_TIMEOUT_MS = 6_000
const MAX_BYTES = 5_000_000
/** Sitemap files fetched at most per site (the index + its children). */
const MAX_FILES = 8

async function getText(url: string): Promise<string | null> {
    try {
        const res = await fetch(url, { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS), redirect: "follow", headers: { accept: "application/xml,text/xml,text/plain,*/*" } })
        if (!res.ok) return null
        const text = await res.text()
        return text.slice(0, MAX_BYTES)
    } catch {
        return null
    }
}

const decode = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").trim()

function tag(block: string, name: string): string | null {
    const m = block.match(new RegExp(`<(?:[a-z0-9]+:)?${name}[^>]*>([\\s\\S]*?)</(?:[a-z0-9]+:)?${name}>`, "i"))
    return m?.[1] ? decode(m[1]) : null
}

function blocks(xml: string, name: string): string[] {
    return [...xml.matchAll(new RegExp(`<(?:[a-z0-9]+:)?${name}[\\s>][\\s\\S]*?</(?:[a-z0-9]+:)?${name}>`, "gi"))].map((m) => m[0])
}

/** robots.txt `Sitemap:` lines, else `<origin>/sitemap.xml`. */
async function sitemapUrls(origin: string): Promise<string[]> {
    const robots = await getText(`${origin}/robots.txt`)
    const listed = robots
        ? [...robots.matchAll(/^\s*sitemap\s*:\s*(\S+)\s*$/gim)].map((m) => m[1]!).filter((u) => /^https?:\/\//i.test(u))
        : []
    return listed.length ? [...new Set(listed)].slice(0, MAX_FILES) : [`${origin}/sitemap.xml`]
}

/**
 * url key (text.ts urlKey) -> lastmod (epoch ms) for every sitemap entry that HAS a valid lastmod. Pages missing from
 * the map have no date to go by, so the caller reads them.
 */
export async function sitemapLastmods(siteUrl: string): Promise<Map<string, number>> {
    const out = new Map<string, number>()
    let origin: string
    try {
        origin = new URL(siteUrl).origin
    } catch {
        return out
    }
    const queue = await sitemapUrls(origin)
    const seen = new Set<string>()
    while (queue.length && seen.size < MAX_FILES) {
        const url = queue.shift()!
        if (seen.has(url)) continue
        seen.add(url)
        const xml = await getText(url)
        if (!xml) continue
        // A sitemap index: queue its children (one level is all most sites use; MAX_FILES bounds the rest).
        for (const b of blocks(xml, "sitemap")) {
            const loc = tag(b, "loc")
            if (loc && /^https?:\/\//i.test(loc) && !seen.has(loc)) queue.push(loc)
        }
        for (const b of blocks(xml, "url")) {
            const loc = tag(b, "loc")
            const lastmod = tag(b, "lastmod")
            if (!loc || !lastmod) continue
            const at = Date.parse(lastmod)
            const key = urlKey(loc)
            if (!key || !Number.isFinite(at)) continue
            out.set(key, Math.max(at, out.get(key) ?? 0))
        }
    }
    return out
}
