// @repo/webdata - read a page with Boli's own reader first, and only when it cannot (a bot wall, a page drawn by
// JavaScript, a file type it does not read, a site that will not answer it) with Firecrawl. One rule for Kura's
// read_link and Jawaf's website import (plan/main/kura/kura-tools.md tasks 9 and 14).
//
// The caller meters: `via === 'firecrawl'` is a billed scrape (`creditsUsed`), `via === 'boli'` costs nothing.
import { AppError } from '@repo/errors'
import { firecrawlScrape, isFirecrawlConfigured } from './firecrawl'
import { publicUrl } from './public-url'
import { readPage, ReadPageError, type ReadPageFailure } from './reader'

export interface ReadOrScrapeOptions {
    /** PDF bytes -> text, for our reader (Firecrawl reads PDFs itself). */
    pdfToText?: (bytes: Uint8Array) => Promise<string>
    /** Our reader's whole budget. Default 8 s. */
    ownTimeoutMs?: number
    /** Firecrawl's budget. Default 30 s. */
    scrapeTimeoutMs?: number
    /** Firecrawl's cache age (ms): 0 = fresh. Our reader always reads fresh. */
    maxAge?: number
    pdfMaxPages?: number
}

export interface ReadOrScrapeResult {
    url: string
    title: string
    markdown: string
    /** The page's HTTP status as far as known (404 / 410 = gone). */
    statusCode: number | null
    via: 'boli' | 'firecrawl'
    /** Firecrawl credits used (0 for ours). */
    creditsUsed: number
    /** Why our reader handed over to Firecrawl. */
    ownFailure?: ReadPageFailure
    ms: number
}

/**
 * Throws an AppError: `validation` for an address that may not be read, `unknown` for a page neither could read (its
 * message says why), and Firecrawl's own errors (ratelimit / network / quota) unchanged so a job can wait and retry.
 */
export async function readOrScrape(url: string, opts: ReadOrScrapeOptions = {}): Promise<ReadOrScrapeResult> {
    const started = Date.now()
    const allowUrl = (next: string) => {
        const ok = publicUrl(next)
        return ok instanceof URL ? null : ok.problem
    }
    let own: ReadPageError
    try {
        const page = await readPage(url, { allowUrl, timeoutMs: opts.ownTimeoutMs ?? 8_000, pdfToText: opts.pdfToText })
        return { url: page.url, title: page.title, markdown: page.markdown, statusCode: page.status, via: 'boli', creditsUsed: 0, ms: Date.now() - started }
    } catch (err) {
        if (!(err instanceof ReadPageError)) throw err
        own = err
    }
    if (own.kind === 'refused') throw new AppError('validation', own.message)
    if (own.kind === 'not_found') {
        return { url, title: '', markdown: '', statusCode: own.status ?? 404, via: 'boli', creditsUsed: 0, ownFailure: own.kind, ms: Date.now() - started }
    }
    if (!isFirecrawlConfigured()) throw new AppError('unknown', own.message)
    const page = await firecrawlScrape(url, {
        formats: ['markdown'],
        onlyMainContent: true,
        pdfMaxPages: opts.pdfMaxPages ?? 5,
        timeoutMs: opts.scrapeTimeoutMs ?? 30_000,
        ...(opts.maxAge !== undefined ? { maxAge: opts.maxAge } : {}),
    })
    return {
        url: page.url,
        title: (page.title ?? '').trim(),
        markdown: page.markdown,
        statusCode: page.statusCode,
        via: 'firecrawl',
        creditsUsed: page.creditsUsed ?? 1,
        ownFailure: own.kind,
        ms: Date.now() - started,
    }
}
