/*
 * The clay pictures on the landing (plan/web/site/landing-clay.md). Niraj makes each image from its prompt on a free image tool;
 * the file goes in apps/web/public/clay/<id>.webp (cwebp -q 80; 28-63 kB each) and its id goes in
 * CLAY_READY. Until then the page draws a soft placeholder with the file name, so nothing breaks and nothing is faked.
 *
 * Every prompt is STYLE + the person. Make the first one, then give that image back to the tool as the style reference
 * for the rest, so all of them look like one family.
 */

export const CLAY_STYLE =
    "Soft 3D clay-style character illustration. Rounded, friendly shapes, smooth matte clay with a gentle glow, warm soft studio light from the upper left, one soft shadow under the figure. Plain warm off-white background (#F6EFE2), nothing else in the background. No outlines, no text, no letters, no logos. Waist-up, centred, square 1:1. Simple and calm, muted warm colours with one small touch of sky blue (#3D8FD6). The person is from Nepal, in everyday clothes."

export type ClayId = "guide" | "shop" | "finance" | "school" | "developer" | "owner" | "heroWide" | "heroPhone" | "jawafCounter" | "cubeOpen" | "cubeTuned"

export type Clay = {
    id: ClayId
    /** What the drawing shows, for the alt text. */
    alt: string
    /** The person and what they are doing - appended to CLAY_STYLE. */
    prompt: string
    /** The file's size in pixels (the portraits are 3:4, the guide square). */
    w: number
    h: number
}

export const CLAY: Readonly<Record<ClayId, Clay>> = {
    guide: {
        id: "guide",
        alt: "A young man in a red jacket with a woven collar, smiling",
        prompt: "The first style test: a young Nepali man, waist-up, in a red wrap jacket with a woven border, hands resting in front, plain ground.",
        w: 1024,
        h: 1024,
    },
    shop: {
        id: "shop",
        w: 864,
        h: 1152,
        alt: "A shop owner at her counter at night, smiling at her phone",
        prompt: "A Nepali woman in her thirties who runs a small grocery shop, at her counter at night under a warm lamp, smiling at her phone where a few round chat bubbles float up. Two or three jars on a shelf behind her, softly blurred.",
    },
    finance: {
        id: "finance",
        w: 864,
        h: 1152,
        alt: "A support person with a headset sorting message cards into trays",
        prompt: "A young Nepali man at a finance company help desk, light blue shirt and a headset, calmly sorting three floating message cards into three small trays. Relaxed, a small smile. The cards and trays have no readable text.",
    },
    school: {
        id: "school",
        w: 864,
        h: 1152,
        alt: "A school office worker holding a notice while a paper plane flies off it",
        prompt: "A Nepali woman who works in a school office, in a kurta with a cardigan, holding a notice sheet and pointing at it while a small paper plane flies off the page. Friendly and sure of herself. The sheet has no readable text.",
    },
    developer: {
        id: "developer",
        w: 864,
        h: 1152,
        alt: "A developer at a laptop with a small glowing cube floating above the keys",
        prompt: "A young Nepali developer with glasses and a hoodie at an open laptop, a small glowing sky-blue rounded cube floating above the keyboard. Pleased, focused smile. The screen shows no readable text.",
    },
    owner: {
        id: "owner",
        w: 864,
        h: 1152,
        alt: "A business owner holding a small glowing cube in both hands",
        prompt: "A Nepali business owner in his forties in a neat shirt and dhaka topi, holding a small glowing sky-blue rounded cube in both cupped hands, looking at it with a proud, gentle smile.",
    },
    heroWide: {
        id: "heroWide",
        w: 1920,
        h: 1080,
        alt: "A morning in the Kathmandu valley: a schoolgirl with her phone, a young woman at a laptop, an elder with a stick and a shopkeeper at her counter, the stupa and the mountains behind",
        prompt: "Wide 16:9 clay panorama of the valley; the top half empty pale sky for the headline.",
    },
    heroPhone: {
        id: "heroPhone",
        w: 720,
        h: 1280,
        alt: "A morning in the Kathmandu valley: a shopkeeper at her counter and a schoolgirl with her phone, the stupa and the mountains behind",
        prompt: "The same valley framed tall for a phone; the top half empty sky.",
    },
    jawafCounter: {
        id: "jawafCounter",
        w: 1152,
        h: 864,
        alt: "A schoolgirl asks a question on her phone at a small shop while the shopkeeper reads the answer on hers",
        prompt: "A neighbourhood shop in the morning, the shopkeeper and a schoolgirl each with a phone, a blank stand on the counter, space above both for speech bubbles.",
    },
    cubeOpen: {
        id: "cubeOpen",
        w: 1024,
        h: 1024,
        alt: "",
        prompt: "A soft rounded cube of matte warm-grey clay on white.",
    },
    cubeTuned: {
        id: "cubeTuned",
        w: 1024,
        h: 1024,
        alt: "",
        prompt: "The same cube, translucent and glowing sky blue, on white.",
    },
}

/** File names differ from the ids where the id is camelCase. */
const FILE: Partial<Record<ClayId, string>> = { heroWide: "hero-wide", heroPhone: "hero-phone", jawafCounter: "jawaf-counter", cubeOpen: "cube-open", cubeTuned: "cube-tuned" }

/** Ids whose file is in public/clay. Add one when its image lands. */
export const CLAY_READY: readonly ClayId[] = ["guide", "shop", "finance", "school", "developer", "owner", "heroWide", "heroPhone", "jawafCounter", "cubeOpen", "cubeTuned"]

export const clayReady = (id: ClayId) => CLAY_READY.includes(id)
export const claySrc = (id: ClayId) => `/clay/${FILE[id] ?? id}.webp`
