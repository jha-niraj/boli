// @repo/webdata - read ONE web page ourselves: fetch it, then turn its HTML into readable markdown. No third party.
//
// This is what ChatGPT and Claude do when a person pastes a link: their own fetcher downloads the page and strips it to
// text. A page we cannot read this way (a bot wall, a page built by JavaScript, a file type we do not know) throws a
// `ReadPageError` whose `fallback` says a browser-based scraper (Firecrawl) could still try. Plan:
// plan/main/kura/kura-tools.md task 9.
//
// - Redirects are followed by hand so the caller's `allowUrl` checks EVERY hop (a public link must not bounce to a
//   private address).
// - Bounded: `timeoutMs` for the whole read, at most `maxBytes` of body.
// - A link the person pasted is a user-initiated read (like ChatGPT-User / Claude-User): robots.txt is not checked here;
//   crawlers use `fetchRobots` / `robotsAllows`.
// - Pure string work, no DOM library: it runs the same on Workers and in Node.

export type ReadPageFailure =
    /** The address was refused by `allowUrl` (private, local, not http). */
    | 'refused'
    /** 404 / 410. */
    | 'not_found'
    /** 401 / 403 / 429 / 503 or a bot challenge page. */
    | 'blocked'
    /** HTML with almost no text: the page is drawn by JavaScript. */
    | 'needs_browser'
    /** A file type this reader does not turn into text. */
    | 'unsupported'
    /** Could not connect, timed out, or another HTTP error. */
    | 'network'

export class ReadPageError extends Error {
    constructor(
        readonly kind: ReadPageFailure,
        message: string,
        readonly status?: number,
    ) {
        super(message)
        this.name = 'ReadPageError'
    }

    /** A browser-based scraper might still read it. */
    get fallback(): boolean {
        return this.kind === 'blocked' || this.kind === 'needs_browser' || this.kind === 'unsupported' || this.kind === 'network'
    }
}

export interface ReadPageOptions {
    /** Checks every address, the first and each redirect: return a reason to refuse it, or null to allow it. */
    allowUrl?: (url: string) => string | null
    /** Whole read, connect to last byte. Default 15 s. */
    timeoutMs?: number
    /** Body bytes read at most (the rest is ignored). Default 3 MB. */
    maxBytes?: number
    /** PDF bytes -> text. Without it a PDF is `unsupported`. */
    pdfToText?: (bytes: Uint8Array) => Promise<string>
}

export interface ReadPageResult {
    /** The final address, after redirects. */
    url: string
    title: string
    /** Readable text as light markdown (headings, lists, table rows). */
    markdown: string
    kind: 'html' | 'text' | 'pdf'
    status: number
    /** Body bytes read. */
    bytes: number
    /** The body was longer than `maxBytes` and was cut. */
    truncated: boolean
    ms: number
}

const MAX_REDIRECTS = 5
const DEFAULT_TIMEOUT_MS = 15_000
const DEFAULT_MAX_BYTES = 3 * 1024 * 1024
/** Fewer readable characters than this from an HTML page of at least MIN_HTML_FOR_SPA bytes = drawn by JavaScript. */
const MIN_TEXT_CHARS = 200
const MIN_HTML_FOR_SPA = 8_000

const HEADERS: Record<string, string> = {
    // A browser-like string with our name: some sites refuse an empty or unknown agent outright.
    'user-agent': 'Mozilla/5.0 (compatible; BoliReader/1.0; +https://bolihq.com)',
    accept: 'text/html,application/xhtml+xml,text/plain;q=0.9,text/markdown;q=0.9,application/json;q=0.8,application/pdf;q=0.8,*/*;q=0.5',
    'accept-language': 'en,ne;q=0.9',
}

// ─── Fetch ────────────────────────────────────────────────────────────────────

async function readBody(res: Response, maxBytes: number): Promise<{ bytes: Uint8Array; truncated: boolean }> {
    if (!res.body) return { bytes: new Uint8Array(0), truncated: false }
    const reader = res.body.getReader()
    const parts: Uint8Array[] = []
    let total = 0
    let truncated = false
    for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (total + value.byteLength > maxBytes) {
            parts.push(value.subarray(0, maxBytes - total))
            total = maxBytes
            truncated = true
            await reader.cancel().catch(() => {})
            break
        }
        parts.push(value)
        total += value.byteLength
    }
    const bytes = new Uint8Array(total)
    let at = 0
    for (const p of parts) {
        bytes.set(p, at)
        at += p.byteLength
    }
    return { bytes, truncated }
}

function charsetOf(contentType: string, head: Uint8Array): string {
    const fromHeader = /charset\s*=\s*["']?([\w-]+)/i.exec(contentType)?.[1]
    if (fromHeader) return fromHeader
    // <meta charset="..."> or <meta http-equiv="content-type" content="text/html; charset=...">, in the first 4 KB.
    const sniff = new TextDecoder('latin1').decode(head.subarray(0, 4096))
    return /<meta[^>]+charset\s*=\s*["']?([\w-]+)/i.exec(sniff)?.[1] ?? 'utf-8'
}

function decode(bytes: Uint8Array, charset: string): string {
    try {
        return new TextDecoder(charset.toLowerCase(), { fatal: false, ignoreBOM: false }).decode(bytes)
    } catch {
        return new TextDecoder('utf-8').decode(bytes)
    }
}

const CHALLENGE = /cf-chl|challenge-platform|<title>\s*(just a moment|attention required|access denied|verifying you are human)|captcha-delivery|px-captcha|_incapsula_resource|ddos-guard/i

// ─── HTML -> markdown ─────────────────────────────────────────────────────────

const NAMED: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', ensp: ' ', emsp: ' ', thinsp: ' ', ndash: '-', mdash: '-',
    minus: '-', hellip: '...', lsquo: "'", rsquo: "'", sbquo: "'", ldquo: '"', rdquo: '"', bdquo: '"', laquo: '"', raquo: '"',
    copy: '(c)', reg: '(R)', trade: '(TM)', middot: '-', bull: '-', rarr: '->', larr: '<-', times: 'x', divide: '/', deg: ' deg',
    rupee: 'Rs', euro: 'EUR', pound: 'GBP', cent: 'c', zwj: '', zwnj: '', shy: '',
}

export function decodeEntities(text: string): string {
    return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
        if (code[0] === '#') {
            const n = code[1] === 'x' || code[1] === 'X' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
            if (!Number.isFinite(n) || n <= 0 || n > 0x10ffff) return ''
            // Dashes as plain hyphens (Boli's text rule); everything else as the character.
            if (n === 0x2013 || n === 0x2014 || n === 0x2212) return '-'
            if (n === 0xa0) return ' '
            return String.fromCodePoint(n)
        }
        const named = NAMED[code.toLowerCase()]
        return named ?? whole
    })
}

/** The tag's whole element starting at `openAt` (balanced over the same tag name), or null. */
function elementAt(html: string, tag: string, openAt: number): string | null {
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi')
    re.lastIndex = openAt
    let depth = 0
    for (let m = re.exec(html); m; m = re.exec(html)) {
        if (m[0].endsWith('/>')) continue
        depth += m[1] ? -1 : 1
        if (depth === 0) return html.slice(openAt, m.index + m[0].length)
    }
    return null
}

function removeElements(html: string, tags: string[]): string {
    let out = html
    for (const tag of tags) {
        // Repeat so nested copies of the same tag go too; bounded.
        for (let i = 0; i < 5; i++) {
            const next = out.replace(new RegExp(`<${tag}\\b[^>]*>(?:(?!<${tag}\\b)[\\s\\S])*?</${tag}>`, 'gi'), ' ')
            if (next === out) break
            out = next
        }
        // An opening tag never closed (broken HTML) is dropped on its own.
        out = out.replace(new RegExp(`<${tag}\\b[^>]*/?>`, 'gi'), ' ')
    }
    return out
}

/** Elements whose role, id or class says "not the content". */
const CHROME_ATTR = /\b(?:role\s*=\s*["'](?:navigation|banner|contentinfo|complementary|search|dialog|alertdialog)["']|aria-hidden\s*=\s*["']true["'])/i
/** The bare `hidden` attribute (not the word inside a class list: Tailwind's `hidden lg:block` is real content). */
const BARE_HIDDEN = /\shidden(?=\s|$)/i
// "menu" is NOT here: a restaurant's food menu is content (navigation menus go with <nav> and role=navigation).
const CHROME_NAME = /(?:^|[\s_-])(cookie|consent|gdpr|newsletter|popup|modal|share|social|breadcrumb|sidebar|related|recommend|advert|ads|promo|comments?|skip-link|navbar|topbar|masthead|site-header|site-footer|footer)(?:$|[\s_-])/i

function dropChromeBlocks(html: string): string {
    let out = html
    const opener = /<(div|section|ul|ol|span|p|aside|nav|header|footer)\b([^>]*)>/gi
    // Walk openers; remove the balanced element when its attributes mark it as page chrome. Bounded passes.
    for (let pass = 0; pass < 3; pass++) {
        let changed = false
        opener.lastIndex = 0
        for (let m = opener.exec(out); m; m = opener.exec(out)) {
            const attrs = m[2] ?? ''
            const names = [...attrs.matchAll(/\b(?:id|class)\s*=\s*["']([^"']*)["']/gi)].map((a) => a[1]).join(' ')
            const bareHidden = BARE_HIDDEN.test(attrs.replace(/=\s*(["'])[\s\S]*?\1/g, '='))
            if (!CHROME_ATTR.test(attrs) && !bareHidden && !CHROME_NAME.test(names)) continue
            const el = elementAt(out, m[1]!, m.index)
            if (!el) continue
            out = out.slice(0, m.index) + ' ' + out.slice(m.index + el.length)
            opener.lastIndex = m.index
            changed = true
        }
        if (!changed) break
    }
    return out
}

/** Characters of text inside <p> and <li> - a rough "how much reading is in here". */
function proseScore(html: string): number {
    let n = 0
    for (const m of html.matchAll(/<(p|li|h[1-6]|td|blockquote|pre)\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
        n += m[2]!.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().length
    }
    return n
}

/** Readable characters in an element (tags out, spaces squeezed). */
function textLength(html: string): number {
    return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim().length
}

/**
 * The part of the page that holds the reading: <main>, an <article>, or a content-named block; else the body. Of the
 * blocks holding most of the reading, the SMALLEST wins: a blog's <article> rather than the <main> around it with the
 * related posts and the closing call to action (compare 2026-12-19: gurukulhq.com blog posts). `mainText` = readable
 * characters of the page's <main> (null without one): almost none means the page is drawn by JavaScript.
 */
function mainRegion(html: string): { region: string; mainText: number | null } {
    const body = /<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html
    const candidates: string[] = []
    let mainText: number | null = null
    for (const tag of ['main', 'article']) {
        for (const m of body.matchAll(new RegExp(`<${tag}\\b[^>]*>`, 'gi'))) {
            const el = elementAt(body, tag, m.index!)
            if (!el) continue
            candidates.push(el)
            if (tag === 'main') mainText = Math.max(mainText ?? 0, textLength(el))
        }
    }
    const named = /<(div|section)\b[^>]*\b(?:id|class)\s*=\s*["'][^"']*\b(content|main-content|article|article-body|post|post-body|entry-content|story|story-body|news-detail|detail|page-content)\b[^"']*["'][^>]*>/gi
    for (const m of body.matchAll(named)) {
        const el = elementAt(body, m[1]!, m.index!)
        if (el) candidates.push(el)
    }
    const total = proseScore(body)
    // A <main> holding one article: keep the main from its start (the headline and intro sit above the article) up to
    // the article's end - what follows is related posts and a call to action (compare 2026-12-19, gurukulhq.com).
    const mainEl = candidates.find((c) => /^<main\b/i.test(c))
    if (mainEl) {
        const articles = [...mainEl.matchAll(/<article\b[^>]*>/gi)]
        const article = articles.length === 1 ? elementAt(mainEl, 'article', articles[0]!.index!) : null
        const mainScore = proseScore(mainEl)
        if (article && mainScore >= MIN_TEXT_CHARS && proseScore(article) >= mainScore * 0.4) {
            return { region: mainEl.slice(0, articles[0]!.index! + article.length), mainText }
        }
    }
    const scored = candidates.map((c) => ({ c, score: proseScore(c) }))
    const bestScore = Math.max(0, ...scored.map((x) => x.score))
    // A region with most of the page's reading wins; a small one (a teaser box) does not.
    if (bestScore < Math.max(MIN_TEXT_CHARS, total * 0.35)) return { region: body, mainText }
    const close = scored.filter((x) => x.score >= bestScore * 0.65).sort((a, b) => a.c.length - b.c.length)
    return { region: close[0]!.c, mainText }
}

function titleOf(html: string): string {
    const og = /<meta[^>]+property\s*=\s*["']og:title["'][^>]*content\s*=\s*["']([^"']+)["']/i.exec(html)?.[1]
        ?? /<meta[^>]+content\s*=\s*["']([^"']+)["'][^>]*property\s*=\s*["']og:title["']/i.exec(html)?.[1]
    const title = og ?? /<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? /<h1[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1] ?? ''
    return decodeEntities(title.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
}

/**
 * The page's own structured text from JSON-LD: an article's `articleBody` (news sites often ship the full story there
 * even when the HTML is drawn by script) and a FAQPage's questions and answers (gurukulhq.com /demo: the form is drawn
 * by script, the FAQ is in JSON-LD). Light markdown, "" when there is none.
 */
function jsonLdText(html: string): string {
    let article = ''
    const faq: string[] = []
    const str = (v: unknown): string => (typeof v === 'string' ? decodeEntities(v.replace(/<[^>]+>/g, ' ')).replace(/[ \t]+/g, ' ').trim() : '')
    const walk = (v: unknown, depth: number): void => {
        if (depth > 6 || !v || typeof v !== 'object') return
        if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return }
        const o = v as Record<string, unknown>
        const body = str(o.articleBody)
        if (body.length > article.length) article = body
        if (o['@type'] === 'Question') {
            const q = str(o.name)
            const ans = o.acceptedAnswer && typeof o.acceptedAnswer === 'object' ? str((o.acceptedAnswer as Record<string, unknown>).text) : ''
            if (q && ans && faq.length < 30) faq.push(`### ${q}\n\n${ans}`)
        }
        for (const x of Object.values(o)) if (x && typeof x === 'object') walk(x, depth + 1)
    }
    for (const m of html.matchAll(/<script[^>]+type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
        try {
            walk(JSON.parse(m[1]!), 0)
        } catch { /* not valid JSON */ }
    }
    return [article, ...(faq.length ? ['## Questions and answers', ...faq] : [])].filter(Boolean).join('\n\n')
}

function tidy(text: string): string {
    return text
        .split('\n')
        .map((l) => l.replace(/[ \t ]+/g, ' ').trim())
        .filter((l, i, all) => l !== '' || (i > 0 && all[i - 1] !== ''))
        .join('\n')
        .replace(/\n{3,}/g, '\n\n')
        // Leftover bullets and bars with nothing in them.
        .replace(/^\s*(?:-|\||- \|)\s*$/gm, '')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
}

/** HTML -> light markdown: the main region's headings, paragraphs, lists and table rows, as plain readable text. */
export function htmlToMarkdown(html: string): { title: string; markdown: string; mainText: number | null } {
    const title = titleOf(html)
    let h = html.replace(/<!--[\s\S]*?-->/g, ' ')
    h = removeElements(h, ['script', 'style', 'noscript', 'template', 'svg', 'math', 'iframe', 'object', 'canvas', 'video', 'audio', 'select', 'button', 'dialog'])
    const picked = mainRegion(h)
    h = picked.region
    h = removeElements(h, ['nav', 'aside', 'form', 'footer'])
    h = dropChromeBlocks(h)
    // A header outside an article is site chrome; inside one it holds the headline (kept: its h1 survives).
    h = h.replace(/<header\b[^>]*>(?:(?!<h[12]\b)[\s\S])*?<\/header>/gi, ' ')

    const md = h
        .replace(/<h([1-6])\b[^>]*>([\s\S]*?)<\/h\1>/gi, (_, level: string, inner: string) => `\n\n${'#'.repeat(Number(level))} ${inner.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()}\n\n`)
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/<li\b[^>]*>/gi, '\n- ')
        .replace(/<\/(p|div|section|article|main|header|ul|ol|table|blockquote|pre|figure|figcaption|dl|address)>/gi, '\n\n')
        .replace(/<(p|div|section|blockquote|pre|figure|dl|address)\b[^>]*>/gi, '\n\n')
        .replace(/<\/tr>/gi, ' |\n')
        .replace(/<tr\b[^>]*>/gi, '\n| ')
        .replace(/<\/t[dh]>/gi, ' | ')
        .replace(/<dt\b[^>]*>/gi, '\n')
        .replace(/<dd\b[^>]*>/gi, ': ')
        .replace(/<img\b[^>]*\balt\s*=\s*["']([^"']{3,120})["'][^>]*>/gi, ' ')
        .replace(/<[^>]+>/g, '')
    let markdown = tidy(decodeEntities(md))
        // Table rows lose the doubled bars the cell rule leaves.
        .replace(/\|\s*\|/g, '|')
    // Lines that are only UI words left behind ("Share", "Menu", "Read more") are dropped.
    markdown = markdown.split('\n').filter((l) => !/^(share|menu|search|read more|skip to (main )?content|close|toggle navigation|back to top|login|log in|sign in|sign up|subscribe)$/i.test(l.trim())).join('\n')
    return { title, markdown: tidy(markdown), mainText: picked.mainText }
}

// ─── Read ─────────────────────────────────────────────────────────────────────

export async function readPage(url: string, opts: ReadPageOptions = {}): Promise<ReadPageResult> {
    const started = Date.now()
    const deadline = AbortSignal.timeout(opts.timeoutMs ?? DEFAULT_TIMEOUT_MS)
    const maxBytes = opts.maxBytes ?? DEFAULT_MAX_BYTES

    let current = url
    let res: Response | null = null
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const refused = opts.allowUrl?.(current) ?? null
        if (refused) throw new ReadPageError('refused', refused)
        try {
            res = await fetch(current, { headers: HEADERS, redirect: 'manual', signal: deadline })
        } catch (err) {
            const timedOut = err instanceof DOMException && (err.name === 'TimeoutError' || err.name === 'AbortError')
            throw new ReadPageError('network', timedOut ? 'The page took too long to answer.' : 'Could not reach that page.')
        }
        if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
            current = new URL(res.headers.get('location')!, current).href
            await res.body?.cancel().catch(() => {})
            res = null
            continue
        }
        break
    }
    if (!res) throw new ReadPageError('network', 'The page redirected too many times.')

    const status = res.status
    if (status === 404 || status === 410) throw new ReadPageError('not_found', 'That page does not exist (404).', status)
    if (status === 401 || status === 403 || status === 429 || status === 503) {
        await res.body?.cancel().catch(() => {})
        throw new ReadPageError('blocked', 'The site refused automatic reading.', status)
    }
    if (status >= 400) {
        await res.body?.cancel().catch(() => {})
        throw new ReadPageError('network', `The site answered with an error (${status}).`, status)
    }

    const contentType = (res.headers.get('content-type') ?? '').toLowerCase()
    const { bytes, truncated } = await readBody(res, maxBytes)
    const finalUrl = current
    const done = (kind: ReadPageResult['kind'], title: string, markdown: string): ReadPageResult => ({
        url: finalUrl, title, markdown, kind, status, bytes: bytes.byteLength, truncated, ms: Date.now() - started,
    })

    const isPdf = contentType.includes('application/pdf') || (bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46)
    if (isPdf) {
        if (!opts.pdfToText) throw new ReadPageError('unsupported', 'PDFs are not read here.')
        if (truncated) throw new ReadPageError('unsupported', 'The PDF is too large to read here.')
        const text = tidy(await opts.pdfToText(bytes).catch(() => ''))
        if (!text) throw new ReadPageError('unsupported', 'The PDF has no text layer (a scan).')
        return done('pdf', decodeURIComponent(new URL(finalUrl).pathname.split('/').pop() ?? '') || finalUrl, text)
    }

    const isHtml = contentType.includes('html') || (!contentType && /^\s*<(!doctype html|html)/i.test(decode(bytes.subarray(0, 512), 'utf-8')))
    if (isHtml) {
        const html = decode(bytes, charsetOf(contentType, bytes))
        if (CHALLENGE.test(html.slice(0, 20_000))) throw new ReadPageError('blocked', 'The site showed a bot check.', status)
        const read = htmlToMarkdown(html)
        const { title } = read
        let { markdown } = read
        // The page has a <main> with almost nothing in it: its content is drawn by JavaScript, and what we would return
        // is the site's menu (compare 2026-12-19: gurukulhq.com /accessibility and /demo). Its JSON-LD text (an article
        // body, an FAQ) is used when there is some; otherwise a browser has to read it.
        const thinMain = read.mainText !== null && read.mainText < MIN_TEXT_CHARS * 2
        if (thinMain || markdown.length < MIN_TEXT_CHARS * 3) {
            const structured = jsonLdText(html)
            if (structured.length >= MIN_TEXT_CHARS && (thinMain || structured.length > markdown.length)) {
                markdown = title ? `# ${title}\n\n${structured}` : structured
            } else if (thinMain) {
                throw new ReadPageError('needs_browser', 'The page is drawn by JavaScript.', status)
            }
        }
        // Almost no text: drawn by JavaScript when the page is big or carries scripts (eval 2026-12-19: NEPSE's app
        // shell was 17 characters of a small HTML file); a genuinely tiny static page is returned as it is.
        if (markdown.length < MIN_TEXT_CHARS && (html.length >= MIN_HTML_FOR_SPA || /<script\b[^>]*\bsrc=/i.test(html))) {
            throw new ReadPageError('needs_browser', 'The page is drawn by JavaScript.', status)
        }
        return done('html', title, markdown)
    }

    if (contentType.startsWith('text/') || contentType.includes('json') || contentType.includes('xml') || contentType.includes('markdown')) {
        const text = decode(bytes, charsetOf(contentType, new Uint8Array(0)))
        return done('text', decodeURIComponent(new URL(finalUrl).pathname.split('/').pop() ?? '') || finalUrl, tidy(text))
    }
    throw new ReadPageError('unsupported', `That link is a file Boli does not read (${contentType.split(';')[0] || 'unknown type'}).`)
}
