/**
 * The email art: Boli's lockup, the Dhaka strip and the pixel Himalaya band as PNG (2x), for `@repo/email`'s layout.
 * Mail clients do not render SVG or web fonts, so the real brand components are drawn once in headless Chrome and saved
 * as images to apps/main/public/email/ (served at `${MAIN_APP_URL}/email/<name>.png`).
 *
 *   CHROME_BIN="/path/to/Google Chrome for Testing" npx tsx packages/brand/scripts/email-art.mts
 *
 * Re-run after the logo, the Dhaka palette or the pixel scene changes, then commit the PNGs. Sizes here must match
 * the width/height attributes in packages/email/src/layout.ts (ART there).
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { createElement as h } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { BoliLogo } from '../src/boli-logo.tsx'
import { DhakaStrip } from '../src/dhaka-strip.tsx'
import { PixelHimalaya } from '../src/pixel-himalaya.tsx'
import { PIXEL_SCENES } from '../src/pixel-himalaya-data.ts'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const OUT = join(ROOT, 'apps/main/public/email')
const SCALE = 2

/** CSS px. The email shows each image at exactly this size. */
export const ART = {
    logo: { w: 100, h: 32 },
    dhaka: { w: 600, h: 24 },
    himalaya: { w: 600, h: Math.round((600 / PIXEL_SCENES.strip.w) * PIXEL_SCENES.strip.h) },
} as const

const chrome = process.env.CHROME_BIN
if (!chrome || !existsSync(chrome)) {
    console.error('CHROME_BIN is not set to a Chrome / Chromium binary (Playwright\'s "Google Chrome for Testing" works).')
    process.exit(1)
}

// fill-boli-* classes -> the hex values from boli.css, so the pixel scene and the logo's dot paint without Tailwind.
const css = readFileSync(join(ROOT, 'packages/brand/src/styles/boli.css'), 'utf8')
const tokens = new Map<string, string>()
for (const m of css.matchAll(/--(?:color-)?boli-([a-z-]+):\s*(#[0-9a-fA-F]{3,8})/g)) if (!tokens.has(m[1]!)) tokens.set(m[1]!, m[2]!)
tokens.set('blue', tokens.get('sky-ink') ?? '#1d64a3')
const fills = [...tokens].map(([k, v]) => `.fill-boli-${k}{fill:${v}}`).join('')
const font = pathToFileURL(join(ROOT, 'apps/main/app/fonts/FrauncesLatin.woff2')).href

// One page per image at its exact size; Chrome screenshots each at 2x with a transparent ground.
const head = `<!doctype html><html><head><meta charset="utf-8"><style>
@font-face{font-family:Fraunces;src:url("${font}") format("woff2");font-weight:100 900}
:root{--font-boli-serif:Fraunces}
html,body{margin:0;background:transparent;overflow:hidden}
${fills}
.logo{display:flex;align-items:center;height:${ART.logo.h}px;color:#141414;font-size:26px}
/* No Tailwind here: the lockup's own classes (inline-flex, gap, size-[1em]) written out. */
.logo>span{display:inline-flex;align-items:center;gap:.26em;line-height:1;white-space:nowrap}
.logo svg{width:1em;height:1em;flex:none}
svg{display:block}
</style></head><body>`
const bodies: Record<keyof typeof ART, string> = {
    logo: `<div class="logo">${renderToStaticMarkup(h(BoliLogo, { size: 26 }))}</div>`,
    dhaka: renderToStaticMarkup(h(DhakaStrip, { tone: 'sky', scale: 2, tile: 'slim' })).replace('<svg', `<svg width="${ART.dhaka.w}"`),
    himalaya: renderToStaticMarkup(h(PixelHimalaya, { variant: 'strip' })).replace('<svg', `<svg width="${ART.himalaya.w}" height="${ART.himalaya.h}"`),
}

const work = join(tmpdir(), `boli-email-art-${process.pid}`)
mkdirSync(work, { recursive: true })
mkdirSync(OUT, { recursive: true })
for (const [name, size] of Object.entries(ART) as [keyof typeof ART, { w: number; h: number }][]) {
    const page = join(work, `${name}.html`)
    const file = join(OUT, `${name}.png`)
    writeFileSync(page, `${head}${bodies[name]}</body></html>`)
    rmSync(file, { force: true })
    const r = spawnSync(chrome, [
        '--headless', '--disable-gpu', '--hide-scrollbars', '--virtual-time-budget=2000',
        `--force-device-scale-factor=${SCALE}`, '--default-background-color=00000000',
        `--window-size=${size.w},${size.h}`, `--screenshot=${file}`, pathToFileURL(page).href,
    ], { encoding: 'utf8' })
    if (!existsSync(file)) {
        console.error(`Chrome did not write ${name}.png`, r.stderr)
        process.exit(1)
    }
    const png = readFileSync(file)
    console.log(`${name}.png  ${png.readUInt32BE(16)}x${png.readUInt32BE(20)}  ${png.length} bytes  (shown at ${size.w}x${size.h})`)
}
rmSync(work, { recursive: true, force: true })
