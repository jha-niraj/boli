/**
 * Plain words for Jawaf's read items, shared by every screen that counts or lists them. Pure (client components import
 * this).
 *
 * One word (next-fixes 27): a SOURCE is anything Jawaf read - a website page or a file. Where counts show, say what they
 * are: "20 pages and 1 file", not "21 sources".
 */

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** "20 pages and 1 file", "3 pages", "1 file"; "" when both are 0. */
export function sourcesLabel(pages: number, files: number): string {
    const parts = [pages ? plural(pages, "page", "pages") : "", files ? plural(files, "file", "files") : ""].filter(Boolean)
    return parts.join(" and ")
}

/** Short words that read as letters, not words ("ai" -> "AI"). */
const ACRONYMS = new Set(["ai", "api", "faq", "faqs", "sms", "seo", "hr", "it", "ui", "ux", "ceo", "erp", "crm", "lms", "pdf", "qr", "nrb", "ngo", "ktm", "usa", "uk"])
/** Words a site often runs together with "us" ("aboutus" -> "About us"). */
const JOINED_US = /^(about|contact|join|reach|visit|meet|email|call|follow|find|support)us$/

function wordsOf(segment: string): string {
    let s = segment
    try { s = decodeURIComponent(s) } catch { /* keep it as it is */ }
    s = s.replace(/\.(html?|php|aspx?|jsp)$/i, "").replace(/[-_+.]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase()
    if (!s) return ""
    const joined = s.match(JOINED_US)
    if (joined) s = `${joined[1]} us`
    const words = s.split(" ").map((w) => (ACRONYMS.has(w) ? w.toUpperCase() : w))
    const first = words[0] ?? ""
    words[0] = first === first.toUpperCase() ? first : first.charAt(0).toUpperCase() + first.slice(1)
    return words.join(" ")
}

/**
 * A readable title from a page address when the site map had none: "/aboutus" -> "About us", "/features/ai" ->
 * "Features - AI", "/" -> "Home". Ids and long hashes are left out.
 */
export function titleFromPath(url: string | null): string {
    if (!url) return ""
    let path = url
    try { path = new URL(url).pathname } catch { /* already a path */ }
    const segments = path.split("/").filter((p) => p && !/^[0-9a-f-]{16,}$/i.test(p) && !/^\d+$/.test(p))
    if (!segments.length) return "Home"
    return segments.map(wordsOf).filter(Boolean).join(" - ") || "Home"
}
