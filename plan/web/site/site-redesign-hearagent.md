# Public site redesign: notch nav, real-UI sections, finer people, every page

| | |
|---|---|
| **App / module** | `web/site` (+ `packages/brand/src/art/valley`) |
| **Status** | In progress |
| **Opened** | 2026-12-10 |
| **Last updated** | 2026-12-10 (owner review round 1) |
| **Files** | `apps/web/components/public/*` (nav, section, heroes, new `mocks/`), `apps/web/app/_landing/*`, `apps/web/app/(public)/**`, `packages/brand/src/art/valley/*`; design review: `apps/web/app/design/_navbar`, `_ideas` |

## What was asked

Niraj, 2026-12-09/10, after comparing hearagent.app with boli.gurukulhq.com: "I loved how they have shown [the
product]... on the second section [we] are drawing the pixels which is not looking professional". Reviewed on
/design (tabs Navbar and Landing ideas), then picked (AskUserQuestion, 2026-12-10):
- **Navbar: C, a Boli notch** - white, hung from the top edge, concave ears, 18px bottom corners - "and the dropdown
  that should open should be really well". The menus open by **the notch growing into the mega panel** (Dynamic
  Island style; moving between menus morphs the content; Esc / leaving closes). **Phone:** the notch grows to full
  screen "but leave some space below so that when the user clicks on that it closes".
- **Landing: all four idea blocks** - two-line headings with an italic second line + the product in a frame under the
  hero copy; Why Boli as a bento of real-UI cards (replaces the four self-drawing pixel story panels); a product tour
  with tabs (Kura / API keys / Usage / Jawaf); how-it-works steps each with a small screen + one pricing card with a
  pack switch. "Landing page is really good and all the designs is good."
- **Hero: keep the pixel valley**, but make the people (student, developer, elder, shopkeeper) "more clearer, more
  human": **taller, finer pixel art** (about twice as tall, real proportions, eyes with whites, eyebrows, hands,
  shaded clothes), same pixel style as the scene, keeping their idle motions.
- **Every page, same patterns:** two-line italic headings everywhere; About rebuilt and "perfectly show the story"
  (the pixel story panels move to About); Products, Kura, Jawaf; Models + /models/boli-chat; Docs index, Blog,
  Guides, Changelog, Contact.

## What "done" looks like

- Every public page shows the notch nav; hovering / focusing a menu grows the notch into its panel smoothly
  (reduced-motion: no morph, instant), keyboard works (Tab, Enter, Esc, arrows as today), the panel never covers the
  page in a way that traps scroll; on a phone the menu button grows the notch into a full-height sheet that leaves a
  strip at the bottom which closes it on tap.
- The landing order and content follow the Landing ideas tab; real numbers only from `@repo/boli`; no invented
  customers or reviews; mock-ups are divs/spans (no controls except the shared Segmented switches).
- Hero people are visibly human at 1440px and on a phone; scene and motions intact; LCP headline unchanged.
- Every listed page uses the shared primitives (TwoLine headings, AppFrame, real-UI cards) instead of one-off markup;
  About tells the story with the pixel story panels.
- `apps/web` scoped typecheck exit 0; one browser pass per page at desktop and 390px (iframe); no sideways scroll.

## Tasks

- [x] **1. Notch nav + morphing mega panel + phone sheet** (wave 1, agent A)
  - Verified: lead 2026-12-10: scoped tsc (landing, (public), components/public, valley) exit 0. Chrome localhost:3102: white notch with ears over the hero sky; hover Products -> the notch grows into the panel, hover Resources -> morphs to its panel, pointer away -> closes. 390px iframe: menu button grows the notch into a sheet with the four accordions + Log in / Sign up, a strip of page left below; Products accordion opens; tapping the strip closes it.
- [x] **2. Hero people redrawn (valley sprites)** (wave 1, agent B)
  - Verified: lead: agent renders checked (sprites-final.png, banner-b.png): people 33-38px tall with eye whites, brows, hands, shaded clothes; on the landing at 1440 and 390 they read clearly, bubbles anchored. Note: /design?tab=art still shows its own older valley copy (apps/web/app/design/_art/valley).
- [x] **3. Shared primitives + landing rebuilt** - TwoLine heading in `section.tsx` / heroes, `components/public/mocks/*`
  (AppFrame, Bubble, BentoCard, PixelMonth, StepCard, tour, pricing card) from `app/design/_ideas`, landing sections
  (wave 1, agent C)
  - Done in code (2026-12-10), not yet checked: `TwoLine` / `TWO_LINE_SECOND` / `SectionHead` + `SectionTitle`
    `second` and `id` in `section.tsx`; `second` on `PageHero`, `ProductHero`, `CtaBand`, `FaqSection` (each backwards
    compatible); `components/public/mocks/` = `app-frame` (AppFrame, FrameBar, FrameSidebar, ScreenTitle),
    `chat-bubble`, `bento-card`, `pixel-month`, `step-card`, `product-tour` (client), `pricing-card` (client), `sample.ts`
    (illustrative data; every rupee worked out from `@repo/boli`). Landing: hero two-line headline; new `showcase.tsx`
    (Kura frame in its own band under the hero, so the valley stays clear); `story.tsx` -> bento; new `tour.tsx` after
    Products; how-it-works -> three StepCards; pricing -> one card + facts column; two-line titles on every section.
    `story-panels.tsx`, `steps-panels.tsx`, `pricing-packs.tsx` kept (About, /kura use them).
  - Verified: lead: landing in Chrome: two-line h1, Kura frame band, Why Boli bento (7 real-UI cards), products, tour, steps, pricing card. AppFrame address pill reads APP_HOST (localhost:3100 in dev).
- [x] **4. About rebuilt, the story told with the pixel story panels** (wave 2)
  - Verified: lead: /about hero with gold valley, story panels draw on scroll, chapters below.
- [x] **5. Products, Kura, Jawaf pages in the same patterns** (wave 2)
  - Verified: lead: /kura hero two lines; /jawaf Playground frame (Namuna Pasal sample, sources, Fix this answer); /products loads.
- [x] **6. Models + /models/boli-chat** (wave 2)
  - Verified: lead: /models hero with the real model card (Rs 2 / Rs 6 from @repo/boli).
- [x] **7. Docs index, Blog, Guides, Changelog, Contact: headings, heroes, cards** (wave 2)
  - Verified: lead: /docs (three steps), /blog (featured card), /changelog (sand cards, Latest), /contact (form card) all render; HTTP 200 for all 13 pages.
- [x] **8. Lead: typecheck, one browser pass (desktop + 390px), commit offered via the picker**
  - Verified: lead: one tsc pass exit 0, no em/en dashes in the touched folders; 390px iframe scrollWidth = 390 on all 13 pages (only clipped pixel-art SVGs and code blocks inside their own scrollers exceed). Commit offered via the picker.

## Owner review, round 1 (2026-12-10)

Niraj reviewed localhost:3102 with screenshots. Each point, as asked:

- [x] **9. Tour scrolls through the tabs** - landing "The app" and /products "One account": the section pins and scrolling
  steps Kura -> API keys -> Usage -> Jawaf; a tab press scrolls to its step; bigger frame. ONE component (ProductTour)
  for both pages.
  - Verified: lead 2026-12-10, Chrome localhost:3102: scrolling the landing #app track at 10/35/60/90% shows Kura / API keys / Usage / Jawaf (frame pinned at the same top), pressing API keys scrolls to its step; /products uses the same ProductTour; 390px iframe: pinned, Usage screen fits, scrollWidth 390.
- [x] **10. /products "On the roadmap" cards align** - Kagaj and Swar drawings in equal-height panels so the names line
  up; the Swar drawing bigger.
  - Verified: lead: /products #later - Kagaj and Swar titles both at y=508; Swar wave fills the panel (56 bars, h-24).
- [x] **11. /kura settings editable** - the settings card is real sliders + think switch; the code tabs on the right
  rebuild from them, so Copy copies the tuned call.
  - Verified: lead: /kura #code - ArrowRight x4 on Temperature -> 0.75, the Python tab reads temperature=0.75, Reset shows; colours return after the lazy highlighter loads.
- [x] **12. No localhost in drawings** - every frame address and sample link in a mock-up shows `app.bolihq.com`
  (display only, `DISPLAY_APP_HOST`); copyable code keeps the real env origin (so staging code works on staging).
  - Verified: lead: grep - no APP_HOST left in drawings; tour address pill reads app.bolihq.com/keys; Jawaf share links app.bolihq.com/j/namuna-pasal. Code samples keep API_ORIGIN (localhost only in dev).
- [x] **13. /models copy** - "Being tested on 39 public government notices" -> what is tested, not a small count.
  - Verified: lead: /models shows "Tested on receipts, invoices, forms and Nepali government pages".
- [x] **14. /models "Ask in Kura or call it" - code card the same height as the chat frame.**
  - Verified: lead: /models #try - chat frame bottom 1028 = code card bottom 1028.
- [x] **15. /models/boli-chat is about the model, not a second /kura** - hero shows the API call and its response
  (model, usage, cost) instead of the Kura chat; API first in the actions and the closing band.
  - Verified: lead: /models/boli-chat hero = ApiFrame (request, 200 OK, answer, usage, Rs 0.000452 from @repo/boli); actions Get API key + Quickstart; closing band API first.
- [x] **16. Footer lines** - full-width rules and vertical lines between the columns (a grid), nothing hanging.
  - Verified: lead: footer on /docs/quickstart - full-width rules top and bottom, vertical lines either side of the column and between brand / Product / Developers / Company.
- [x] **17. Docs quickstart: the coding-agent prompt at the top of the page.**
  - Verified: lead: /docs/quickstart - "Use a coding agent" is the first heading and first TOC item.
- [x] **18. Blog / guides "On this page" wider** so items do not wrap.
  - Verified: lead: blog post at 1512px - TOC 264px, all 7 items on one line (range client rects = 1 each).
- [x] **19. Lead: typecheck, browser pass, commit via picker, deploy commands.**
  - Verified: lead: scoped tsc (changed web files + ui slider) exit 0; no em/en dashes in the diff; 390px iframe scrollWidth 390 on /, /products, /kura, /jawaf, /models, /models/boli-chat, /docs/quickstart, the blog post.
