/**
 * Side by side: Boli's own page reader vs Firecrawl on the SAME pages (plan/main/kura/kura-tools.md task 14). Calls
 * both directly (no Kura, no Jawaf job), then runs each text through what the Jawaf import does next (cleanMarkdown,
 * chunkMarkdown), so the numbers are the ones an import would see.
 *
 *   cd apps/main && node --env-file=.env.local --import tsx scripts/reader-compare.mts [--out=<file.json>] [--reuse=<file.json>]
 *
 * Spends one Firecrawl credit per page; --reuse takes Firecrawl's side from an earlier run (ours is read again). Writes the full texts and numbers to --out (default
 * scripts/results/reader-compare-<date>.json) for the comparison page.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { extractPdfText } from '@repo/pdf'
import { chunkMarkdown, cleanMarkdown, estimateTokens } from '@repo/jawaf/text'
import { firecrawlScrape, isFirecrawlConfigured, publicUrl, readPage, ReadPageError } from '@repo/webdata'

const PAGES: { url: string; what: string }[] = [
    { what: 'Home page', url: 'https://gurukulhq.com/' },
    { what: 'About us', url: 'https://gurukulhq.com/aboutus' },
    { what: 'Feature page (billing)', url: 'https://gurukulhq.com/features/billing' },
    { what: 'Compare page (Fedena)', url: 'https://gurukulhq.com/compare/fedena' },
    { what: 'Changelog entry', url: 'https://gurukulhq.com/changelog/a-calmer-dark-mode' },
    { what: 'Blog post (NEB grading)', url: 'https://gurukulhq.com/blog/neb-grading-system-gpa-calculation' },
    { what: 'Blog post in Nepali (IEMIS)', url: 'https://gurukulhq.com/blog/iemis-in-nepali' },
    { what: 'Demo booking page (a form)', url: 'https://gurukulhq.com/demo' },
    { what: 'Policy page (accessibility)', url: 'https://gurukulhq.com/accessibility' },
    { what: 'Pricing', url: 'https://gurukulhq.com/pricing' },
]

const out = process.argv.find((a) => a.startsWith('--out='))?.slice(6)
    ?? new URL(`./results/reader-compare-${new Date().toISOString().slice(0, 10)}.json`, import.meta.url).pathname
const reusePath = process.argv.find((a) => a.startsWith('--reuse='))?.slice(8)
const reused = new Map<string, Record<string, unknown>>(
    reusePath ? (JSON.parse(readFileSync(reusePath, 'utf8')) as { rows: { url: string; firecrawl: Record<string, unknown> }[] }).rows.map((r) => [r.url, r.firecrawl]) : [],
)
if (!reused.size && !isFirecrawlConfigured()) throw new Error('FIRECRAWL_API_KEY is not set')

const allowUrl = (u: string) => {
    const ok = publicUrl(u)
    return ok instanceof URL ? null : ok.problem
}
const stats = (md: string) => {
    const clean = cleanMarkdown(md)
    return {
        chars: clean.length,
        tokens: estimateTokens(clean),
        headings: (clean.match(/^#{1,6} /gm) ?? []).length,
        tableRows: (clean.match(/^\|.*\|\s*$/gm) ?? []).length,
        chunks: chunkMarkdown(clean).length,
        devanagari: (clean.match(/[ऀ-ॿ]/g) ?? []).length,
        text: clean,
    }
}

const rows = []
for (const p of PAGES) {
    const t0 = Date.now()
    let ours: Record<string, unknown>
    try {
        const page = await readPage(p.url, { allowUrl, timeoutMs: 12_000, pdfToText: async (b) => (await extractPdfText(b)).pages.slice(0, 5).join('\n\n') })
        ours = { ok: true, ms: page.ms, status: page.status, title: page.title, bytes: page.bytes, ...stats(page.markdown) }
    } catch (err) {
        ours = { ok: false, ms: Date.now() - t0, error: err instanceof ReadPageError ? `${err.kind}: ${err.message}` : String(err) }
    }
    const t1 = Date.now()
    let firecrawl: Record<string, unknown>
    if (reused.has(p.url)) firecrawl = reused.get(p.url)!
    else try {
        const page = await firecrawlScrape(p.url, { formats: ['markdown'], onlyMainContent: true, pdfMaxPages: 5, timeoutMs: 30_000, maxAge: 0 })
        firecrawl = { ok: true, ms: Date.now() - t1, status: page.statusCode, title: page.title ?? '', credits: page.creditsUsed ?? 1, rawChars: page.markdown.length, ...stats(page.markdown) }
    } catch (err) {
        firecrawl = { ok: false, ms: Date.now() - t1, error: err instanceof Error ? err.message : String(err) }
    }
    rows.push({ ...p, ours, firecrawl })
    const s = (r: Record<string, unknown>) => (r.ok ? `${r.ms}ms ${r.chars}ch ${r.chunks} chunks ${r.headings}h` : `FAIL ${r.error}`)
    console.log(`${p.what.padEnd(30)} ours ${s(ours)} | firecrawl ${s(firecrawl)}`)
}
mkdirSync(new URL('./results/', import.meta.url), { recursive: true })
writeFileSync(out, JSON.stringify({ at: new Date().toISOString(), rows }, null, 2))
console.log(`Wrote ${out}`)
