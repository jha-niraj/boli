/**
 * Link reader eval (plan/main/kura/kura-tools.md task 10): real pages through Boli's own reader (`readPage`) and,
 * with --firecrawl, through Firecrawl too. Per page: worked or why not, time, characters, whether the must-have
 * phrase made it into the text, and the path Kura's read_link would take (ours, Firecrawl fallback, or an answer).
 *
 *   cd apps/main && node --env-file=.env.local --import tsx scripts/link-reader-eval.mts [--firecrawl] [--only=3,7] [--show=3]
 *
 * --firecrawl spends one Firecrawl credit per page (not metered: this is a script, not a workspace).
 * --show=N prints the first 1,500 characters of page N from our reader, to judge the text by eye.
 * Writes scripts/results/link-reader-<date>.json.
 */
import { mkdirSync, writeFileSync } from 'node:fs'
import { extractPdfText } from '@repo/pdf'
import { firecrawlScrape, isFirecrawlConfigured, publicUrl, readPage, ReadPageError } from '@repo/webdata'

interface Case { url: string; must: string; what: string }

const CASES: Case[] = [
    { what: 'Wikipedia article', url: 'https://en.wikipedia.org/wiki/Pokhara', must: 'Phewa' },
    { what: 'Nepal tax office home (Nepali)', url: 'https://ird.gov.np/', must: 'राजस्व' },
    { what: 'Nepal Rastra Bank home', url: 'https://www.nrb.org.np/', must: 'Rastra Bank' },
    { what: 'Ministry of Finance', url: 'https://mof.gov.np/', must: 'अर्थ' },
    { what: 'English news home', url: 'https://kathmandupost.com/', must: 'Kathmandu' },
    { what: 'English news home 2', url: 'https://english.onlinekhabar.com/', must: 'Nepal' },
    { what: 'Nepali news home (Devanagari)', url: 'https://www.onlinekhabar.com/', must: 'नेपाल' },
    { what: 'Docs page (React)', url: 'https://react.dev/learn', must: 'component' },
    { what: 'Docs page (MDN)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status/404', must: 'Not Found' },
    { what: 'Docs page (Next.js)', url: 'https://nextjs.org/docs', must: 'Next.js' },
    { what: 'GitHub repo README', url: 'https://github.com/oven-sh/bun', must: 'JavaScript' },
    { what: 'Raw markdown file', url: 'https://raw.githubusercontent.com/oven-sh/bun/main/README.md', must: 'Bun' },
    { what: 'Long blog post (Bun 1.5)', url: 'https://bun.com/blog/bun-v1.5', must: 'bun compile' },
    { what: 'Company blog index', url: 'https://blog.cloudflare.com/', must: 'Cloudflare' },
    { what: 'Plain HTML list (HN)', url: 'https://news.ycombinator.com/', must: 'comments' },
    { what: 'BBC News home', url: 'https://www.bbc.com/news', must: 'BBC' },
    { what: 'PDF file', url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf', must: 'Dummy PDF' },
    { what: 'Shop built by JavaScript (Daraz)', url: 'https://www.daraz.com.np/', must: 'Daraz' },
    { what: 'Stock exchange app (NEPSE)', url: 'https://www.nepalstock.com/', must: 'NEPSE' },
    { what: 'A 403 page', url: 'https://httpbin.org/status/403', must: '' },
    { what: 'A 404 page', url: 'https://httpbin.org/status/404', must: '' },
]

const args = process.argv.slice(2)
const withFirecrawl = args.includes('--firecrawl')
const only = args.find((a) => a.startsWith('--only='))?.slice(7).split(',').map(Number)
const show = Number(args.find((a) => a.startsWith('--show='))?.slice(7) ?? 0)

const allowUrl = (u: string) => {
    const ok = publicUrl(u)
    return ok instanceof URL ? null : ok.problem
}
const has = (text: string, must: string) => !must || text.toLowerCase().includes(must.toLowerCase())

interface Row {
    n: number; what: string; url: string
    own: { ok: boolean; kind?: string; failure?: string; message?: string; ms: number; chars: number; must: boolean; title?: string }
    firecrawl?: { ok: boolean; ms: number; chars: number; must: boolean; error?: string }
    path: string
}

// The redirect guard, without a third-party redirector (httpbin answers 403 to these now): a fake public page that
// redirects to this machine must be refused before anything is fetched from it.
{
    const realFetch = globalThis.fetch
    const asked: string[] = []
    globalThis.fetch = (async (input: RequestInfo | URL) => {
        const href = String(input instanceof Request ? input.url : input)
        asked.push(href)
        return new Response(null, { status: 302, headers: { location: 'http://127.0.0.1:3100/admin' } })
    }) as typeof fetch
    try {
        await readPage('https://example.com/go', { allowUrl })
        console.log('Redirect guard: FAIL - the redirect to 127.0.0.1 was followed')
    } catch (err) {
        const refused = err instanceof ReadPageError && err.kind === 'refused'
        console.log(`Redirect guard: ${refused && asked.length === 1 ? 'PASS' : 'FAIL'} - ${err instanceof Error ? err.message : err} (fetched: ${asked.join(', ')})`)
    } finally {
        globalThis.fetch = realFetch
    }
}

const rows: Row[] = []
for (const [i, c] of CASES.entries()) {
    const n = i + 1
    if (only && !only.includes(n)) continue
    const t0 = Date.now()
    let own: Row['own']
    let ownText = ''
    try {
        const page = await readPage(c.url, { allowUrl, timeoutMs: 12_000, pdfToText: async (b) => (await extractPdfText(b)).pages.slice(0, 5).join('\n\n') })
        ownText = page.markdown
        own = { ok: true, kind: page.kind, ms: page.ms, chars: page.markdown.length, must: has(`${page.title}\n${page.markdown}`, c.must), title: page.title }
    } catch (err) {
        const e = err instanceof ReadPageError ? err : null
        own = { ok: false, failure: e?.kind ?? 'crash', message: e?.message ?? String(err), ms: Date.now() - t0, chars: 0, must: false }
    }
    const fallback = !own.ok && own.failure !== 'refused' && own.failure !== 'not_found'
    const path = own.ok ? 'ours' : fallback ? 'firecrawl fallback' : `answer: ${own.message}`

    let firecrawl: Row['firecrawl']
    if (withFirecrawl && isFirecrawlConfigured() && own.failure !== 'refused') {
        const t1 = Date.now()
        try {
            const page = await firecrawlScrape(c.url, { formats: ['markdown'], onlyMainContent: true, pdfMaxPages: 5, timeoutMs: 30_000 })
            firecrawl = { ok: true, ms: Date.now() - t1, chars: page.markdown.length, must: has(page.markdown, c.must) }
        } catch (err) {
            firecrawl = { ok: false, ms: Date.now() - t1, chars: 0, must: false, error: err instanceof Error ? err.message.slice(0, 80) : String(err) }
        }
    }
    rows.push({ n, what: c.what, url: c.url, own, firecrawl, path })
    const fc = firecrawl ? ` | firecrawl ${firecrawl.ok ? `${firecrawl.ms}ms ${firecrawl.chars}ch must:${firecrawl.must ? 'yes' : 'NO'}` : `FAIL ${firecrawl.error}`}` : ''
    const mine = own.ok ? `${own.kind} ${own.ms}ms ${own.chars}ch must:${own.must ? 'yes' : 'NO'}` : `${own.failure} (${own.message}) ${own.ms}ms`
    console.log(`${String(n).padStart(2)}. ${c.what.padEnd(40)} ours ${mine}${fc} -> ${path}`)
    if (show === n) console.log(`\n----- page ${n}: ${own.title ?? ''}\n${ownText.slice(0, 1500)}\n-----\n`)
}

const okRows = rows.filter((r) => r.own.ok)
const median = (xs: number[]) => (xs.length ? [...xs].sort((a, b) => a - b)[Math.floor(xs.length / 2)]! : 0)
console.log(`\nOurs: read ${okRows.length}/${rows.length}, must-have phrase in ${okRows.filter((r) => r.own.must).length}/${okRows.length} read, median ${median(okRows.map((r) => r.own.ms))} ms`)
const fcRows = rows.filter((r) => r.firecrawl?.ok)
if (withFirecrawl) console.log(`Firecrawl: read ${fcRows.length}/${rows.filter((r) => r.firecrawl).length}, must-have in ${fcRows.filter((r) => r.firecrawl!.must).length}/${fcRows.length}, median ${median(fcRows.map((r) => r.firecrawl!.ms))} ms`)
console.log(`Kura paths: ours ${rows.filter((r) => r.path === 'ours').length}, Firecrawl fallback ${rows.filter((r) => r.path === 'firecrawl fallback').length}, answered without reading ${rows.filter((r) => r.path.startsWith('answer')).length}`)

mkdirSync(new URL('./results/', import.meta.url), { recursive: true })
const file = new URL(`./results/link-reader-${new Date().toISOString().slice(0, 10)}.json`, import.meta.url)
writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), withFirecrawl, rows }, null, 2))
console.log(`Wrote ${file.pathname}`)
