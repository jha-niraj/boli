# The product pages in clay: Jawaf, Kura, Products, Enterprise, Pricing

| | |
|---|---|
| **App / module** | `web/site` |
| **Status** | Done |
| **Opened** | 2026-12-21 |
| **Last updated** | 2026-12-21 |
| **Files** | `apps/web/components/public/product-hero.tsx`, `apps/web/app/_landing/cta-band.tsx`, `apps/web/app/(public)/{jawaf,kura,products,enterprise,pricing}/page.tsx`, `apps/web/public/clay/*` |

## What was asked

Niraj, 2026-12-21, after the clay landing went to `/` (commit d1050f0, plan `landing-clay.md`): carry the new look to
the other pages, product pages first. Picker: **product pages first** (Jawaf, Kura, Products, Enterprise, Pricing);
**clay on the selling pages**, I write prompts and Niraj makes them in Gemini; docs, blog and guides keep their pixel
covers. Footer: "a clay valley strip, and I think the current footer is good and very cool" - read as: keep the pixel
footer as it is and add a low clay valley strip above it (to confirm when the picture arrives).

Warm and light only, Fraunces, no words inside pictures (real text on top), the same loading care as the landing.

## The plan

- [x] 1. `ProductHero` gets a `scene` mode: a full-screen clay picture (wide + phone), anchored to its bottom edge, the
      words on its empty sky, the ground the picture's top-row colour - the landing hero's composition. The pixel
      `art` props stay for pages that have not moved yet.
- [x] 2. Products: the landing's valley stills (no clip) until it gets its own picture, if ever.
- [x] 3. `CtaBand` (every page's last ask): the sky wash becomes the landing close's warm beige.
- [x] 4. Prompts for Jawaf, Kura, Enterprise (wide 16:9 + phone 9:16, the top half empty sky), Pricing (one small
      clay object) and the footer strip - given in chat, kept below.
- [x] 5. Wire each picture as it arrives (webp, sky colour sampled), then a browser pass per page (desktop + 390px).
      Gemini gave 1344x756 wides and no phone versions: phone pictures (720x1280) are cut from the wide around the
      people, the sky carried up from the top rows. Gemini's sparkle marks filled from nearby texture (one faint large,
      one small, bottom right). The wide sits full width on the bottom edge from sm up (never zoomed past the screen
      width), the ground behind it is the picture's top row left to right, its top edge fades in. The hero stays one
      screen (owner, 2026-12-21: "keep the image as one screen ... don't fix this to h-screen"): min-h 100svh only; on
      short wide screens (max-height 880px) the words tighten. The note under the actions sits on a white pill.
- [x] 6. Pricing: its sky-wash hero becomes warm; the clay khutruke beside the headline from md up (multiply blend, so
      its white ground disappears into the band).
- [-] 7. Footer: a low clay valley strip above the pixel footer on every page. Replaced by 9 (owner, 2026-12-21: keep
      the image as the CTA's background so it takes less space); the footer is back as it was.
- [x] 8. Enterprise on a short laptop screen: the first picture had little sky, so the headline sat over the roof. A
      new picture (the office and the man in the bottom half), its sparkle marks filled and cropped to 1264x711.
- [x] 9. `CtaBand` on the clay valley: the card's ground is the picture's sky (its top row left to right), the valley
      runs full width along the card's bottom, fading in at its top; the words sit in the sky. Every page with a CtaBand
      (Jawaf, Kura, Products, Enterprise, Pricing, About, Models, Boli Chat). Docs, blog, guides and legal have no CTA,
      so no valley.

## Verified

- 2026-12-21: scoped tsc over app/page.tsx, app/_landing, product-hero.tsx, tokens.ts and every (public) page.tsx, exit 0;
  pricing page.tsx again after its change, exit 0.
- 2026-12-21: Chrome /products: the clay valley hero with the page's own words; the closing card warm beige;
  /pricing: the top band warm (no sky wash). No console errors.

- 2026-12-21: scoped tsc over the five product pages, product-hero.tsx and site-footer.tsx, exit 0.
- 2026-12-21: Chrome at 1512x812: /jawaf, /kura (note clears the bubble), /enterprise (roof under the headline, item 8),
  /pricing (khutruke right of the headline), footer strip. 390px iframes: /jawaf, /kura, /enterprise, /pricing,
  scrollWidth 390 = 390. No console errors.

- 2026-12-21 (round 2): scoped tsc over cta-band.tsx, enterprise page.tsx and site-footer.tsx, exit 0. Chrome at
  1456x836: /enterprise hero (words in the sky, the office below), the Jawaf and Enterprise CTAs on the valley.
  390px iframes: /enterprise, /jawaf, /kura - scrollWidth 390 = 390. No console errors.

## Prompts (given 2026-12-21)

Files to come, into `apps/web/public/clay/`: `jawaf-hero-wide|phone`, `kura-hero-wide|phone`,
`enterprise-hero-wide|phone` (16:9 and 9:16, the top half empty pale sky), `pricing-khutruke` (1:1, white ground),
`footer-strip` (16:9, the top two thirds empty sky, no people). Style reference: an existing clay picture attached to
each prompt. The exact wording is in the chat message of 2026-12-21.
