/*
 * Twenty textured gradients, after Damir Sokolovsky's set "20 textured gradients for your next project"
 * (x.com/heydamir/status/2127852614994075657, 2 Dec 2026 - the author says they are free to use). Five stops each
 * (0 / 25 / 50 / 75 / 100%) and the texture named on each card. The textures here are CSS / SVG approximations for a
 * brand review on /design, not the author's own files.
 */

export type TextureKind =
    | "hatching" | "flow-lines" | "film-grain" | "digits" | "ring-halftone" | "engraving" | "triangle-dots" | "led-matrix"
    | "hex-dots" | "fluted-glass" | "wave-lines" | "contour-bands" | "ascii" | "braille" | "mezzotint" | "diamond-dots"
    | "bayer-dither" | "pixel-dither" | "crt-scanlines" | "halftone"

export interface TexturedGradient {
    n: number
    name: string
    stops: [string, string, string, string, string]
    texture: TextureKind
    /** The texture's own setting as the card states it ("11 px", "5% lightness"). */
    detail: string
}

export const TEXTURED_GRADIENTS: TexturedGradient[] = [
    { n: 1, name: "Indigo hour", stops: ["#23284F", "#403D6E", "#826897", "#DBA29E", "#F4C99E"], texture: "hatching", detail: "period 11 px" },
    { n: 2, name: "Cedar smoke", stops: ["#1E1A17", "#3A312A", "#685850", "#A09487", "#CFC6BA"], texture: "flow-lines", detail: "spacing 12 px" },
    { n: 3, name: "Moon haze", stops: ["#3A404E", "#A19D98", "#E2D8C7", "#747883", "#232836"], texture: "film-grain", detail: "amount 5% lightness" },
    { n: 4, name: "Kyoto dusk", stops: ["#0A1633", "#1E3D6E", "#8294A8", "#EBAE7E", "#E66C27"], texture: "digits", detail: "cell 16 px" },
    { n: 5, name: "Harbor dawn", stops: ["#0F1A30", "#263953", "#62687C", "#B28887", "#D9A89E"], texture: "ring-halftone", detail: "cell 13 px" },
    { n: 6, name: "Moss light", stops: ["#DFE3D3", "#A6B79C", "#5D765D", "#223225", "#090D0A"], texture: "engraving", detail: "3 layers at 9 px" },
    { n: 7, name: "Yuzu grove", stops: ["#F3EFD2", "#E9DEA1", "#CFC770", "#99A454", "#5B6E3B"], texture: "triangle-dots", detail: "cell 18 px" },
    { n: 8, name: "Aurora field", stops: ["#8AAEDB", "#98C79F", "#487F48", "#0F271A", "#050807"], texture: "led-matrix", detail: "pitch 13 px" },
    { n: 9, name: "Sage horizon", stops: ["#0E1A31", "#2B4872", "#7C9FC4", "#9DB887", "#6F9658"], texture: "hex-dots", detail: "pitch 13 px" },
    { n: 10, name: "Kelp forest", stops: ["#08130F", "#15332F", "#51664D", "#A5A36E", "#E3D7A4"], texture: "fluted-glass", detail: "rib 14 px" },
    { n: 11, name: "Low tide", stops: ["#C8D5C7", "#86B1AC", "#3E767E", "#173C4A", "#0A1A24"], texture: "wave-lines", detail: "pitch 14 px" },
    { n: 12, name: "Fuji morning", stops: ["#F4EAE2", "#ECC8B8", "#C0B7BE", "#7989A7", "#3E5079"], texture: "contour-bands", detail: "band 5.5% lightness" },
    { n: 13, name: "Snow country", stops: ["#D6DADF", "#C7CDD4", "#9BA2AC", "#59606B", "#252A32"], texture: "ascii", detail: "ramp .:-=+*#%@" },
    { n: 14, name: "Lantern dusk", stops: ["#28344F", "#65637A", "#C1AC9A", "#BDA6A3", "#8E939E"], texture: "braille", detail: "dot pitch 7 px" },
    { n: 15, name: "Tottori dunes", stops: ["#1A2B4A", "#476285", "#B2B4AF", "#CCA371", "#A9733F"], texture: "mezzotint", detail: "grain 4 px" },
    { n: 16, name: "Autumn ridge", stops: ["#24160F", "#5D2E1C", "#A45631", "#D3805C", "#EAC08C"], texture: "diamond-dots", detail: "cell 13 px" },
    { n: 17, name: "Persimmon haze", stops: ["#C4CCD3", "#D3BEB8", "#E0A68F", "#E28058", "#D45530"], texture: "bayer-dither", detail: "8x8 at 5 px" },
    { n: 18, name: "Plum ember", stops: ["#2A0E16", "#8F302B", "#BB866C", "#8CBBC4", "#D8D3DC"], texture: "pixel-dither", detail: "cell 10 px" },
    { n: 19, name: "Shrine gate", stops: ["#10121E", "#2D1827", "#7C2D32", "#C57871", "#E2D3CE"], texture: "crt-scanlines", detail: "triad 18 px" },
    { n: 20, name: "Red horizon", stops: ["#0C0B0C", "#7A2621", "#D7585E", "#EEB0BD", "#C2C6CD"], texture: "halftone", detail: "14 px at 45 degrees" },
]

/** Relative luminance of a #RRGGBB colour (WCAG). */
export function luminance(hex: string): number {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0]! + 0.7152 * c[1]! + 0.0722 * c[2]!
}

const svg = (body: string, w: number, h: number) =>
    `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${body}</svg>`)}")`

const NOISE = (freq: number, opacity: number) =>
    svg(`<filter id='n'><feTurbulence type='fractalNoise' baseFrequency='${freq}' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 ${opacity} 0'/></filter><rect width='100%' height='100%' filter='url(#n)'/>`, 180, 180)

/**
 * The texture layer for one gradient: a CSS background drawn in white (`ink` = the colour of the marks), laid over the
 * gradient with a blend mode. Sizes follow the card's stated setting.
 */
export function textureLayer(kind: TextureKind, ink = "255,255,255"): { backgroundImage: string; backgroundSize?: string; opacity: number; mixBlendMode: "soft-light" | "overlay" | "screen" | "normal" } {
    const a = (o: number) => `rgba(${ink},${o})`
    const fill = (o: number) => `fill='rgb(${ink})' fill-opacity='${o}'`
    const stroke = (o: number) => `stroke='rgb(${ink})' stroke-opacity='${o}'`
    switch (kind) {
        case "hatching":
            return { backgroundImage: `repeating-linear-gradient(135deg, ${a(0.55)} 0 1px, transparent 1px 11px)`, opacity: 0.55, mixBlendMode: "soft-light" }
        case "flow-lines":
            return { backgroundImage: svg(`<path d='M0 6 Q 30 2 60 6 T 120 6' fill='none' ${stroke(0.7)} stroke-width='1'/>`, 120, 12), backgroundSize: "120px 12px", opacity: 0.55, mixBlendMode: "soft-light" }
        case "film-grain":
            return { backgroundImage: NOISE(0.9, 0.35), backgroundSize: "180px 180px", opacity: 0.6, mixBlendMode: "overlay" }
        case "digits":
            return { backgroundImage: svg(`<g font-family='monospace' font-size='11' ${fill(0.55)}><text x='3' y='12'>7</text><text x='19' y='12'>4</text><text x='3' y='28'>2</text><text x='19' y='28'>9</text></g>`, 32, 32), backgroundSize: "32px 32px", opacity: 0.6, mixBlendMode: "soft-light" }
        case "ring-halftone":
            return { backgroundImage: `radial-gradient(circle at center, transparent 0 2.5px, ${a(0.6)} 2.5px 3.5px, transparent 3.5px)`, backgroundSize: "13px 13px", opacity: 0.6, mixBlendMode: "soft-light" }
        case "engraving":
            return { backgroundImage: `repeating-linear-gradient(45deg, ${a(0.4)} 0 1px, transparent 1px 9px), repeating-linear-gradient(-45deg, ${a(0.3)} 0 1px, transparent 1px 9px), repeating-linear-gradient(0deg, ${a(0.2)} 0 1px, transparent 1px 9px)`, opacity: 0.5, mixBlendMode: "soft-light" }
        case "triangle-dots":
            return { backgroundImage: svg(`<polygon points='9,4 14,13 4,13' ${fill(0.6)}/>`, 18, 18), backgroundSize: "18px 18px", opacity: 0.55, mixBlendMode: "soft-light" }
        case "led-matrix":
            return { backgroundImage: `radial-gradient(circle, ${a(0.75)} 0 3px, transparent 3.5px)`, backgroundSize: "13px 13px", opacity: 0.55, mixBlendMode: "overlay" }
        case "hex-dots":
            return { backgroundImage: `radial-gradient(circle, ${a(0.6)} 0 3px, transparent 3.5px), radial-gradient(circle, ${a(0.6)} 0 3px, transparent 3.5px)`, backgroundSize: "13px 22.5px", opacity: 0.55, mixBlendMode: "soft-light" }
        case "fluted-glass":
            return { backgroundImage: `repeating-linear-gradient(90deg, ${a(0)} 0, ${a(0.45)} 7px, ${a(0)} 14px)`, opacity: 0.6, mixBlendMode: "soft-light" }
        case "wave-lines":
            return { backgroundImage: svg(`<path d='M0 7 C 17 1, 35 13, 52 7 S 87 1, 104 7' fill='none' ${stroke(0.7)} stroke-width='1.2'/>`, 104, 14), backgroundSize: "104px 14px", opacity: 0.55, mixBlendMode: "soft-light" }
        case "contour-bands":
            return { backgroundImage: svg(`<path d='M0 30 C 60 10, 120 50, 200 26 S 320 8, 400 30' fill='none' ${stroke(0.8)} stroke-width='1'/>`, 400, 46), backgroundSize: "400px 46px", opacity: 0.7, mixBlendMode: "soft-light" }
        case "ascii":
            return { backgroundImage: svg(`<g font-family='monospace' font-size='10' ${fill(0.55)}><text x='1' y='10'>%</text><text x='9' y='10'>#</text><text x='1' y='20'>*</text><text x='9' y='20'>=</text></g>`, 16, 20), backgroundSize: "16px 20px", opacity: 0.6, mixBlendMode: "soft-light" }
        case "braille":
            return { backgroundImage: svg(`<g ${fill(0.65)}><circle cx='2' cy='2' r='1'/><circle cx='2' cy='9' r='1'/><circle cx='9' cy='2' r='1'/><circle cx='2' cy='16' r='1'/><circle cx='9' cy='16' r='1'/></g>`, 14, 21), backgroundSize: "14px 21px", opacity: 0.6, mixBlendMode: "overlay" }
        case "mezzotint":
            return { backgroundImage: NOISE(1.6, 0.55), backgroundSize: "180px 180px", opacity: 0.55, mixBlendMode: "overlay" }
        case "diamond-dots":
            return { backgroundImage: svg(`<rect x='4' y='4' width='5' height='5' transform='rotate(45 6.5 6.5)' ${fill(0.6)}/>`, 13, 13), backgroundSize: "13px 13px", opacity: 0.55, mixBlendMode: "soft-light" }
        case "bayer-dither":
            return { backgroundImage: `conic-gradient(${a(0.5)} 25%, transparent 0 50%, ${a(0.5)} 0 75%, transparent 0)`, backgroundSize: "10px 10px", opacity: 0.35, mixBlendMode: "soft-light" }
        case "pixel-dither":
            return { backgroundImage: `linear-gradient(${a(0.35)} 1px, transparent 1px), linear-gradient(90deg, ${a(0.35)} 1px, transparent 1px)`, backgroundSize: "10px 10px", opacity: 0.6, mixBlendMode: "soft-light" }
        case "crt-scanlines":
            return { backgroundImage: `repeating-linear-gradient(0deg, rgba(0,0,0,0.35) 0 1px, transparent 1px 3px), repeating-linear-gradient(90deg, rgba(255,60,60,0.25) 0 6px, rgba(60,255,90,0.2) 6px 12px, rgba(70,120,255,0.25) 12px 18px)`, opacity: 0.55, mixBlendMode: "overlay" }
        case "halftone":
            return { backgroundImage: `radial-gradient(circle, ${a(0.7)} 0 3.5px, transparent 4px)`, backgroundSize: "14px 14px", opacity: 0.5, mixBlendMode: "soft-light" }
    }
}
