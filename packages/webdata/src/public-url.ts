// @repo/webdata - which addresses a web tool may fetch: public http(s) pages only. Shared by Kura's read_link and the
// page reader (every redirect is checked again). Hosts are not resolved here; on Cloudflare Workers fetch cannot reach
// private networks anyway, and locally this keeps the obvious private and local names out.

function privateV4(host: string): boolean {
    const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host)
    if (!m) return false
    const [a, b] = [Number(m[1]), Number(m[2])]
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168)
        || (a === 100 && b >= 64 && b <= 127) || a >= 224
}

function privateV6(host: string): boolean {
    const h = host.replace(/^\[|\]$/g, '').toLowerCase()
    if (!h.includes(':')) return false
    if (h === '::' || h === '::1') return true
    if (h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe8') || h.startsWith('fe9') || h.startsWith('fea') || h.startsWith('feb')) return true
    // IPv4-mapped (::ffff:10.0.0.1) - check the v4 part.
    const mapped = /::ffff:(\d{1,3}(?:\.\d{1,3}){3})$/.exec(h)
    return mapped ? privateV4(mapped[1]!) : false
}

const BLOCKED_SUFFIXES = ['.localhost', '.local', '.internal', '.lan', '.home', '.corp', '.intranet']

/** A public http(s) URL, or the reason it is refused. (Hosts are not resolved.) */
export function publicUrl(raw: string): URL | { problem: string } {
    let text = raw.trim()
    if (!/^[a-z][a-z0-9+.-]*:/i.test(text)) text = `https://${text}`
    let u: URL
    try {
        u = new URL(text)
    } catch {
        return { problem: 'That is not a web address Kura can read.' }
    }
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return { problem: 'Only http and https pages can be read.' }
    if (u.username || u.password) return { problem: 'Links with a user name or password in them are not read.' }
    const host = u.hostname.toLowerCase().replace(/\.$/, '')
    if (!host || host === 'localhost' || BLOCKED_SUFFIXES.some((s) => host.endsWith(s)) || privateV4(host) || privateV6(host)) {
        return { problem: 'That address is a private or local one. Only public web pages can be read.' }
    }
    if (!host.includes('.') && !host.includes(':')) return { problem: 'That address is not a public web page.' }
    if (u.port && u.port !== '80' && u.port !== '443') return { problem: 'Only pages on the normal web ports can be read.' }
    return u
}
