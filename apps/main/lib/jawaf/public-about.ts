import "server-only"
import { JAWAF_BUSINESS_TYPE_INFO, type JawafBusinessType, type JawafScript } from "@repo/boli/jawaf"
import type { jawafFactSection } from "@repo/db/schema"
import { factBody } from "./indexer"
import { detectScript } from "./script"

/**
 * The public page's About text and suggested questions, both from what the owner APPROVED (plan
 * plan/repo/polish/jawaf-complete-round.md, task J public-page parts). Pure: lib/jawaf/public.ts reads the rows in its
 * one batch and passes them in. Nothing here writes (a render can run on hover).
 */

type FactRow = typeof jawafFactSection.$inferSelect

const ABOUT_MAX_LINES = 4
const ABOUT_MAX_CHARS = 520

function norm(s: string): string {
    return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
}

function escapeHtml(s: string): string {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;")
}

/**
 * A line that is a page title or a breadcrumb, not a sentence about the business: "Staff & HR Management - Gurukul
 * School Platform", "School Website & Public API - Gurukul > A website that is never out of date".
 */
function isTitleLine(line: string, titles: string[]): boolean {
    if (/\s>\s/.test(line)) return true
    const n = norm(line)
    if (!n) return true
    if (titles.some((t) => t.length >= 6 && (n === t || n.startsWith(`${t} `) || (t.length >= 16 && n.includes(t))))) return true
    // "Name - Site" / "Name | Site" with no sentence end: the shape of a <title>.
    return /^[^.!?।]{2,80}\s[-|–:·]\s[^.!?।]{2,60}$/.test(line.trim()) && !/[.!?।]$/.test(line.trim()) && line.trim().split(/\s+/).length <= 10
}

/**
 * The About block's HTML: the approved About section with page titles and breadcrumbs taken out, at most four short
 * lines. When nothing had to go and it is short, the owner's own HTML is kept (their formatting). Falls back to the
 * page tagline (public, set by the owner); null = no About block. `sanitize` is the public allowlist.
 */
export function cleanAboutHtml(input: {
    about: FactRow | undefined
    pageTitles: string[]
    tagline: string | null
    sanitize: (html: string) => string
    isEmpty: (html: string) => boolean
}): string | null {
    const { about } = input
    const titles = [...new Set(input.pageTitles.map(norm).filter(Boolean))]
    if (about) {
        const lines = about.text.split(/\n+/).map((l) => l.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s*/, "").trim()).filter(Boolean)
        const kept = lines.filter((l) => !isTitleLine(l, titles))
        if (kept.length === lines.length && about.text.length <= ABOUT_MAX_CHARS) {
            const html = input.sanitize(about.html)
            if (html && !input.isEmpty(html)) return html
        }
        const picked: string[] = []
        let used = 0
        for (const l of kept) {
            if (picked.length >= ABOUT_MAX_LINES || used + l.length > ABOUT_MAX_CHARS) break
            picked.push(l)
            used += l.length
        }
        if (picked.length === 1) return `<p>${escapeHtml(picked[0]!)}</p>`
        if (picked.length > 1) return `<ul>${picked.map((l) => `<li>${escapeHtml(l)}</li>`).join("")}</ul>`
    }
    const tagline = input.tagline?.trim()
    return tagline ? `<p>${escapeHtml(tagline)}</p>` : null
}

/** Questions drawn from approved fact sections, per script (only for sections that are approved and not empty). */
const FROM_FACT: Record<string, Record<"english" | "romanized" | "devanagari", string>> = {
    prices: { english: "What are your prices?", romanized: "Price kati ho?", devanagari: "शुल्क कति छ?" },
    services: { english: "What services do you offer?", romanized: "Kun kun sewa dinuhuncha?", devanagari: "कुन कुन सेवा दिनुहुन्छ?" },
    location: { english: "Where are you located?", romanized: "Office kaha cha?", devanagari: "कार्यालय कहाँ छ?" },
    hours: { english: "What are your opening hours?", romanized: "Kati baje khulcha?", devanagari: "कति बजे खुल्छ?" },
    about: { english: "What do you do?", romanized: "Tapaiharu ke garnuhuncha?", devanagari: "तपाईंहरू के गर्नुहुन्छ?" },
}
const FACT_ORDER = ["prices", "services", "location", "hours", "about"] as const

function mainScript(text: string): "english" | "romanized" | "devanagari" {
    const s: JawafScript = detectScript(text).script
    return s === "devanagari" || s === "romanized" ? s : "english"
}

/**
 * Up to four suggested questions for the public page. The owner's own list (Settings > Bot) wins; the business type's
 * stock list (copied onto every new bot) does not count as the owner's. Otherwise: up to two of the approved Q&A
 * questions in the bot's main script (short ones first), then one per approved fact section (prices only when a price
 * list is approved). Nothing approved = the stock list.
 */
export function publicSuggestions(input: {
    stored: unknown
    businessType: JawafBusinessType
    facts: FactRow[]
    qaQuestions: string[]
}): string[] {
    const stock = JAWAF_BUSINESS_TYPE_INFO[input.businessType]?.suggested ?? []
    const stored = Array.isArray(input.stored) ? input.stored.filter((s): s is string => typeof s === "string" && !!s.trim()).map((s) => s.trim()) : []
    const stockSet = new Set(stock.map(norm))
    if (stored.length && !stored.every((s) => stockSet.has(norm(s)))) return stored.slice(0, 4)

    const facts = input.facts.filter((f) => f.approved && factBody(f).trim())
    const script = mainScript([...facts.map((f) => f.text), ...input.qaQuestions].join("\n"))
    const out: string[] = []
    const seen = new Set<string>()
    const add = (q: string) => {
        const k = norm(q)
        if (!k || seen.has(k)) return
        seen.add(k)
        out.push(q)
    }
    const qas = input.qaQuestions
        .map((q) => q.trim().replace(/\s+/g, " "))
        .filter((q) => q.length >= 8 && q.length <= 70 && mainScript(q) === script)
        .map((q) => (/[?？]$/.test(q) ? q : `${q.replace(/[.!।]+$/, "")}?`))
        .sort((a, b) => a.length - b.length)
    for (const q of qas.slice(0, 2)) add(q)
    for (const key of FACT_ORDER) {
        if (out.length >= 4) break
        if (facts.some((f) => f.key === key)) add(FROM_FACT[key]![script])
    }
    // One question that fits beats four that do not; the stock list only when the bot has nothing approved.
    return out.length ? out.slice(0, 4) : stock.slice(0, 4)
}
