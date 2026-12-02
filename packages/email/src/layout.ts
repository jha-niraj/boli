/**
 * The email design kit: ONE layout in Boli's look and a few blocks (AGENTS.md "Email"). Tables and inline styles only -
 * that is what mail clients render (no stylesheet classes, flexbox, grid or SVG survive Gmail and Outlook). Every
 * template composes these; none writes its own <html>. The product name comes from SITE (@repo/core/site).
 *
 * The art (the lockup, the Dhaka strip, the pixel Himalaya) is PNG at 2x in apps/main/public/email, drawn from the real
 * brand components by packages/brand/scripts/email-art.mts, and loaded from `${MAIN_APP_URL}/email/`. Every image has
 * alt text and a fixed size, so the mail still reads with images blocked. No MAIN_APP_URL = no images, words only.
 */
import { SITE } from '@repo/core/site'

/** Boli's tokens as raw values (packages/brand/src/styles/boli.css): email cannot read CSS variables. */
const C = {
    ground: '#f7f5f3',
    card: '#ffffff',
    line: '#e6e1db',
    ink: '#141414',
    text: '#3a3a3a',
    muted: '#6b6560',
    sky: '#1d64a3', // text-safe sky: links
    skySoft: '#e4f0fb',
    skyWash: '#cfe4f7',
} as const

const SANS = "'Instrument Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
/** Fraunces where the client loads it (Apple Mail), Georgia everywhere else. */
const SERIF = "Fraunces,Georgia,'Iowan Old Style','Times New Roman',serif"
const MONO = "'Geist Mono','SFMono-Regular',Menlo,Consolas,monospace"

/** CSS px each image is shown at - must match packages/brand/scripts/email-art.mts (ART). */
const ART = {
    logo: { w: 100, h: 32, alt: SITE.name },
    dhaka: { w: 600, h: 24, alt: '' },
    himalaya: { w: 600, h: 102, alt: 'Pixel illustration of the Himalaya above Kathmandu' },
} as const
const WIDTH = 600

/** Read at send time, so staging and production each load their own copy. Null = send without images. */
function artBase(): string | null {
    const raw = typeof process !== 'undefined' ? process.env.MAIN_APP_URL?.trim() : undefined
    if (!raw || !/^https?:\/\//i.test(raw)) return null
    return `${raw.replace(/\/+$/, '')}/email`
}

function img(name: keyof typeof ART, base: string, style = ''): string {
    const a = ART[name]
    return `<img src="${esc(`${base}/${name}.png`)}" width="${a.w}" height="${a.h}" alt="${esc(a.alt)}" style="display:block;width:100%;max-width:${a.w}px;height:auto;border:0;outline:none;text-decoration:none;${style}" />`
}

/** Escape every value that came from a person or the database before it goes into HTML. */
export function esc(value: string | number | null | undefined): string {
    if (value === null || value === undefined) return ''
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
}

/** Only http(s) and mailto links; anything else becomes `#`. */
export function escUrl(url: string | null | undefined): string {
    if (!url) return '#'
    const trimmed = String(url).trim()
    if (!/^(https?:|mailto:)/i.test(trimmed)) return '#'
    return esc(trimmed)
}

/** The mail's one title: serif, like the app's auth and welcome titles. */
export function heading(text: string): string {
    return `<h1 style="margin:0 0 14px;font-family:${SERIF};font-size:26px;line-height:1.25;font-weight:500;letter-spacing:-0.01em;color:${C.ink};">${esc(text)}</h1>`
}

/** A paragraph. Pass already-escaped HTML (use `esc` on any value inside, `link` for a link). */
export function paragraph(html: string): string {
    return `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.65;color:${C.text};">${html}</p>`
}

/** An inline link in the text-safe sky. */
export function link(href: string, label?: string): string {
    return `<a href="${escUrl(href)}" target="_blank" style="color:${C.sky};text-decoration:underline;text-underline-offset:2px;word-break:break-word;">${esc(label ?? href)}</a>`
}

/** The one action: a near-black pill, like the app's buttons. */
export function button(label: string, href: string): string {
    return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 22px;">
  <tr><td style="border-radius:999px;background:${C.ink};">
    <a href="${escUrl(href)}" target="_blank" style="display:inline-block;padding:13px 26px;border-radius:999px;font-family:${SANS};font-size:15px;line-height:1;font-weight:600;color:#ffffff;text-decoration:none;">${esc(label)}</a>
  </td></tr>
</table>`
}

/** The link under a button, for clients that block buttons. */
export function fallbackLink(href: string): string {
    return `<p style="margin:0 0 16px;font-family:${SANS};font-size:13px;line-height:1.6;color:${C.muted};">Or open this link:<br />${link(href)}</p>`
}

/** A one-time code, large and spaced on a sky tint, easy to read and copy. */
export function codeBlock(code: string, note: string): string {
    return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:6px 0 22px;">
  <tr><td align="center" style="padding:22px 16px;border:1px solid ${C.skyWash};border-radius:14px;background:${C.skySoft};">
    <div style="font-family:${MONO};font-size:32px;line-height:1.2;letter-spacing:8px;font-weight:600;color:${C.ink};">${esc(code)}</div>
    <div style="margin-top:8px;font-family:${SANS};font-size:12px;color:${C.muted};">${esc(note)}</div>
  </td></tr>
</table>`
}

/** A hairline between two parts of one mail (the Jawaf claim's Nepali and English halves). */
export function divider(): string {
    return `<div style="margin:22px 0;border-top:1px solid ${C.line};font-size:0;line-height:0;">&nbsp;</div>`
}

/**
 * Label / value rows (a lead's name and phone, a bot's day in numbers): a two-column table, labels muted. Pass plain
 * strings - both sides are escaped here. A row whose value is empty is left out.
 */
export function detailRows(rows: [label: string, value: string | number | null | undefined][]): string {
    const shown = rows.filter(([, v]) => v !== null && v !== undefined && String(v).trim() !== '')
    if (!shown.length) return ''
    const tr = shown
        .map(
            ([label, value], i) =>
                `<tr><td valign="top" style="padding:9px 12px 9px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${SANS};font-size:13px;line-height:1.5;color:${C.muted};white-space:nowrap;">${esc(label)}</td>` +
                `<td valign="top" style="padding:9px 0;${i ? `border-top:1px solid ${C.line};` : ''}font-family:${SANS};font-size:14px;line-height:1.5;color:${C.ink};word-break:break-word;">${esc(value)}</td></tr>`,
        )
        .join('')
    return `<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 20px;">${tr}</table>`
}

/** A short list (visitors' questions, what is still missing). Plain strings, escaped here; each item on its own row. */
export function bulletList(items: string[]): string {
    if (!items.length) return ''
    const tr = items
        .map(
            (item) =>
                `<tr><td valign="top" style="padding:3px 10px 3px 0;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.muted};">&bull;</td>` +
                `<td valign="top" style="padding:3px 0;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.text};word-break:break-word;">${esc(item)}</td></tr>`,
        )
        .join('')
    return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" style="margin:0 0 18px;">${tr}</table>`
}

/** The sign-off line ("- Niraj, Boli"). */
export function signoff(text: string): string {
    return `<p style="margin:4px 0 16px;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.ink};">${esc(text)}</p>`
}

/**
 * The shell: the lockup on the warm ground, a white card under a Dhaka strip, the pixel Himalaya, then the footnote.
 * @param preheader the grey preview line most inboxes show after the subject.
 * @param footnote one line on why this mail arrived ("If you didn't ask for this, ignore it.").
 */
export function layout({ preheader, body, footnote }: { preheader: string; body: string; footnote?: string }): string {
    const year = new Date().getFullYear()
    const base = artBase()
    const brand = base
        ? `<a href="${escUrl(base.replace(/\/email$/, ''))}" target="_blank" style="text-decoration:none;">${img('logo', base, `width:${ART.logo.w}px;`)}</a>`
        : `<span style="font-family:${SERIF};font-size:22px;font-weight:500;color:${C.ink};">${esc(SITE.name)}</span>`
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light only" />
<meta name="supported-color-schemes" content="light only" />
<title>${esc(SITE.name)}</title>
</head>
<body style="margin:0;padding:0;background:${C.ground};-webkit-text-size-adjust:100%;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${esc(preheader)}&#8199;&#847;&#8199;&#847;&#8199;&#847;</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${C.ground};">
  <tr><td align="center" style="padding:28px 12px 32px;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:${WIDTH}px;">
      <tr><td style="padding:0 4px 18px;">${brand}</td></tr>
      <tr><td style="background:${C.card};border:1px solid ${C.line};border-radius:16px;overflow:hidden;">
        ${base ? `<div style="border-radius:16px 16px 0 0;overflow:hidden;font-size:0;line-height:0;">${img('dhaka', base)}</div>` : ''}
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
          <tr><td style="padding:30px 32px 10px;">${body}</td></tr>
        </table>
      </td></tr>
      ${base ? `<tr><td style="padding:22px 0 0;font-size:0;line-height:0;">${img('himalaya', base)}</td></tr>` : ''}
      <tr><td style="padding:${base ? '14px' : '20px'} 4px 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${C.muted};">
        ${footnote ? `${esc(footnote)}<br />` : ''}${esc(SITE.name)} - ${esc(SITE.tagline)} &middot; &copy; ${year}
      </td></tr>
    </table>
  </td></tr>
</table>
</body>
</html>`
}
