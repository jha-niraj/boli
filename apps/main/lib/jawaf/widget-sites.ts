/**
 * The websites allowed to show a bot's chat bubble (plan/repo/polish/jawaf-complete-round.md task I2). Pure and
 * dependency-free: the middleware (frame-ancestors on /j/<slug>/embed), the public route (widget.js and the widget's
 * ask requests), the Share page's editor and its server action all use these, so they cannot disagree.
 *
 * A site is stored as a HOST ("example.com", "shop.example.com", "localhost:8080"), lower case, without "www.".
 * A page on https://www.example.com or https://example.com matches "example.com"; other subdomains need their own
 * entry. Only https pages match, except localhost / 127.0.0.1 (for testing on your own machine).
 */

export const WIDGET_SITES_MAX = 20

const LOCAL = new Set(["localhost", "127.0.0.1"])

/** "https://www.Example.com/contact" / "example.com" / "localhost:8080" -> "example.com" / "localhost:8080"; null when not a site. */
export function normaliseSite(raw: string): string | null {
    const text = raw.trim().toLowerCase()
    if (!text || text.length > 253 || /[\s*<>"'`\\]/.test(text)) return null
    let url: URL
    try {
        url = new URL(/^[a-z][a-z0-9+.-]*:\/\//.test(text) ? text : `https://${text}`)
    } catch {
        return null
    }
    if (url.protocol !== "https:" && url.protocol !== "http:") return null
    if (url.username || url.password) return null
    const hostname = url.hostname.replace(/^www\./, "")
    if (!hostname) return null
    // A real site has a dot (example.com) or is this machine; "intranet" or "com" alone is a typo.
    if (!LOCAL.has(hostname) && !/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(hostname) && !/^\[[0-9a-f:]+\]$/.test(hostname)) return null
    return url.port ? `${hostname}:${url.port}` : hostname
}

/**
 * A browser origin ("https://www.example.com") -> its normalised https origin and host, or null when it is not one a
 * widget may run on (http is only accepted for localhost). The origin returned is safe to put in a CSP header: it is
 * rebuilt by URL, so it holds no spaces, quotes or semicolons.
 */
export function parseHostOrigin(raw: string | null | undefined): { origin: string; site: string } | null {
    if (!raw || raw.length > 300) return null
    let url: URL
    try {
        url = new URL(raw)
    } catch {
        return null
    }
    const local = LOCAL.has(url.hostname)
    if (url.protocol !== "https:" && !(url.protocol === "http:" && local)) return null
    if (url.username || url.password) return null
    const hostname = url.hostname.replace(/^www\./, "")
    return { origin: url.origin, site: url.port ? `${hostname}:${url.port}` : hostname }
}

/** The bot's allowed sites: the saved list, or (never edited) the setup website's host. */
export function widgetSites(bot: { widgetSites: unknown; website: string | null }): string[] {
    if (Array.isArray(bot.widgetSites)) {
        const out = bot.widgetSites.flatMap((s) => (typeof s === "string" ? [normaliseSite(s)] : [])).filter((s): s is string => !!s)
        return [...new Set(out)].slice(0, WIDGET_SITES_MAX)
    }
    const fromSetup = bot.website ? normaliseSite(bot.website) : null
    return fromSetup ? [fromSetup] : []
}

/** May a page on this origin show the bubble? */
export function siteAllowed(sites: string[], origin: string | null | undefined): boolean {
    const parsed = parseHostOrigin(origin)
    return !!parsed && sites.includes(parsed.site)
}
