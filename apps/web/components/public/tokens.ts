/*
 * The C5 sky as Tailwind classes for the public pages, in one place. Text uses `boli-sky-ink` (the token agent A adds
 * to app/boli.css and already uses in components/art/team). TODO(boli.css): once the fill / soft tints exist as
 * tokens (expected `--color-boli-sky-fill`, `--color-boli-sky-soft`), swap the arbitrary values below for them.
 */
export const SKY_TEXT = "text-boli-sky-ink"
export const SKY_FILL_BG = "bg-[#3d8fd6]"
export const SKY_SOFT_BG = "bg-[#e4f0fb]"
export const SKY_DECORATION = "decoration-boli-sky-ink/50"

/**
 * The warm beige of the clay pictures' rooms (owner, 2026-12-21, plan/web/site/landing-clay.md): behind a clay picture
 * so its edge never shows, and the ground of every page's closing card.
 */
export const CLAY_GROUND = "#efe6d8"

/*
 * Warm panels (owner, 2026-12-21: no sky-blue panels left on the public site). The packages' sky tokens stay for the
 * app; on these pages a panel that used the sky wash or a sky gradient takes these instead. Text on them stays
 * boli-ink / boli-text; boli-muted (#6b6560) keeps about 4.5:1 on the darkest stop (#ede3d3).
 */
export const WARM_SOFT_BG = "bg-[#f4ece0]"
/** A diagonal warm wash for a price or summary panel (inline `background`). */
export const WARM_PANEL = "linear-gradient(140deg, #f7f1e7, #ede3d3)"
/** A warm fade to white, for the picture area at the top of a card (Tailwind classes). */
export const WARM_FADE = "bg-linear-to-b from-[#f2e9dc] to-white"
