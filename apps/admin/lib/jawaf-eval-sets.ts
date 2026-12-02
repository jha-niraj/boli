import "server-only"

import { and, db, eq, inArray, isNotNull } from "@repo/db"
import { jawafSource } from "@repo/db/schema"
import gurukulhq from "../../../ml/jawaf-eval/questions/gurukulhq.json"
import type { EvalQuestion } from "@/types/jawaf"

/**
 * The quality-check question sets (ml/jawaf-eval/questions/*.json - the same files the CLI runner uses), matched by the
 * WEBSITE the bot reads (next-fixes 6): any bot whose website, site or page source is on gurukulhq.com uses gurukulhq.json,
 * whatever its page name. The set's `slug` still matches as a fallback (a bot with no website source). A bot without a
 * set cannot be checked yet: write questions/<site>.json from the pages the bot read (ml/jawaf-eval/README.md) and add
 * it to SETS.
 */
interface EvalSet {
    site: string
    slug: string
    questions: EvalQuestion[]
}

const SETS: EvalSet[] = [gurukulhq as EvalSet]

/** "https://www.GurukulHQ.com/x" -> "gurukulhq.com"; null for anything that is not a URL. */
function hostOf(url: string | null | undefined): string | null {
    if (!url) return null
    try {
        return new URL(/^https?:\/\//i.test(url) ? url : `https://${url}`).hostname.toLowerCase().replace(/^www\./, "")
    } catch {
        return null
    }
}

/** The set for a bot: by the host of its website or its site / page sources first, then by its page name. */
export async function evalSetForBot(bot: { id: string; slug: string; website: string | null }): Promise<EvalSet | null> {
    const botId = bot.id
    const sources = await db.select({ url: jawafSource.url }).from(jawafSource)
        .where(and(eq(jawafSource.botId, botId), inArray(jawafSource.kind, ["site", "url"]), isNotNull(jawafSource.url)))
    const hosts = new Set([bot.website, ...sources.map((s) => s.url)].map(hostOf).filter((h): h is string => !!h))
    return SETS.find((s) => { const h = hostOf(s.site); return !!h && hosts.has(h) }) ?? SETS.find((s) => s.slug === bot.slug) ?? null
}
