# The landing, retold: one model that travels, clay people, rounded headings (/new)

| | |
|---|---|
| **App / module** | `web/site` |
| **Status** | On `/`; other pages next |
| **Opened** | 2026-12-21 |
| **Last updated** | 2026-12-21 |
| **Files** | `apps/web/app/page.tsx`, `apps/web/app/_landing/{hero,hero-scene,clay,clay-art,jobs,journey,pricing,close,jawaf-art,bottom-bar}.tsx`, `apps/web/public/clay/*` (art and clips, from the owner) |

## What was asked

Niraj, 2026-12-21: study https://dailokrishi.com/#story/rudilo (the character art, the heading fonts, how the story is
told, the animation and smoothness), learn from it without copying, and show a new landing at `/new`. The live `/`
stays as it is until the owner approves.

Picker answers (2026-12-21):
- **Characters:** "You generate, I prompt" - I write the prompts, Niraj makes the images on a free platform, I wire them.
- **The object that travels:** a flat drawn object for now (no 3D model).
- **Heading font:** a free rounded heavy font; show 2-3 on /new. Fraunces stays in the app.
- **Scope:** landing first; Dhaka stays; the pixel valley retires on the new landing. Pricing / Enterprise later.

## What Dailo Krishi does (read in Chrome, 2026-12-21)

- One object (a three.js jar, `jar.glb` 972 kB, label textures per honey) travels the whole page: centre in the hero,
  turns to show its back by the details, sits centred while the benefits gather round, ends in "Bring Rudilo home".
- Clay-style character renders (webp, 30-100 kB each): soft light, one soft shadow, plain ground, no outline, one
  person doing one thing that shows the line beside it.
- Headings: Froople (heavy, rounded, bouncy) up to ~200px; body Instrument Sans; Baloo 2 800 for Devanagari.
- Story: "From flower to jar" - numbered steps, 3-5 word titles, one sentence each, a bee on a path that draws itself.
- Motion: big headings fade from ghost to solid as they arrive; the page ground cross-fades cream / deep green / sage.
  No GSAP or smooth-scroll library.
- A fixed bottom bar (the five jars + "Order via WhatsApp") stays the whole way down.
- Prixa (TingTing) owns the site; its round bottom-right button is their chat widget.

## The plan

- [x] 1. Fonts: Baloo 2 (Latin + Devanagari), Fredoka, Nunito as next/font/local, loaded by `/new` only; a small
      review switch on /new to compare them (removed when one is chosen).
- [x] 2. `/new` page, noindex, not in the sitemap, inside `PublicShell`:
      the hero and the four steps as ONE sticky scene (the card changes at each step; a dot rail instead of a drawn
      path) -> "Why a model of your own" with four clay people -> where it runs -> ready to use (products) -> in
      writing -> "Tell us one job" with the owner's clay figure -> a bottom bar that stays. The giant word was dropped:
      the site footer already ends on the big pixel "Boli".
- [x] 3. The model object: one flat drawn card that changes state (open model -> tuned on your words -> deployed -> running),
      driven by scroll with framer-motion (already a dependency). Reduced motion: no movement, final states shown.
- [x] 4. Scene grounds that cross-fade between sections (cream, deep ink-blue, sky pale).
- [x] 5. Clay art slots: `public/clay/<name>.webp`; placeholders until the files exist (`CLAY_READY` list).
- [x] 6. Prompts for every image (below) and where to make them for free.
- [ ] 7. Check (reduced motion not yet looked at in a browser): scoped typecheck, then one browser pass on /new (desktop + 390px iframe), reduced motion.

## Image prompts

See the chat message of 2026-12-21 and `apps/web/app/new/clay.ts` (the file names and the per-image prompt live next to
the code that shows them).

## Verified

- 2026-12-21: scoped tsc over app/new + agreement.tsx, exit 0 (twice, after the fixes).
- 2026-12-21: dev server, Chrome: /new 200; hero -> learn (messages fly in) -> tune (cube turns sky, Dhaka edge, name
  Namuna Finance) -> deploy (night ground, four places cycle) -> run (messages leave sorted to desks); clay
  placeholders; Where / Ready to use / In writing / Tell us one job; bottom bar hides at the close. Fixed: card over the
  hero CTA (moved lower), greyish blend between grounds (colours held per step), a giant "boli" that repeated the
  footer's (removed), phone bubbles off screen, phone font switch over the step words.
- 2026-12-21: 390px iframe: scrollWidth 390 = clientWidth 390 (no sideways scroll).
- 2026-12-21: font switch: Baloo 2 / Fredoka / Nunito each change every heading.
- The live `/` is untouched (no edit under app/page.tsx or app/_landing except reading STEPS; agreement.tsx only
  exports CLAUSES).

## Round 2 (owner, 2026-12-21)

Feedback: the colours and design were "too bad" and looked non-serious; no content may be removed; the pricing section
is good but needs rethinking; remove the blue. Six clay images arrived (Gemini; each carries Gemini's small sparkle mark
bottom-right, left as it is).

Picker: **warm and light only** (no dark scenes, sky only as a small accent) - **back to Fraunces** (the rounded fonts
and the switch are gone, their woff2 files deleted) - **every landing section, same order** - pricing as **two doors
side by side** plus **the month estimate**.

- [x] Images to webp (`cwebp -q 80`): guide 28 kB, shop 63, finance 41, school 55, developer 41, owner 49 kB, in
      `apps/web/public/clay/`.
- [x] `/new` = the landing's sections in order: Hero, DhakaBand, jobs (clay people instead of the pixel vignettes, same
      words), what we do (the model card story, light, Fraunces, step list on the left like the landing's), where it
      runs, products, story, Jawaf, agreement (the red-jacket figure under the lead), API, how it works, pricing (two
      doors + calculator), FAQ, the close (warm card with the owner holding his model), the bar that stays.
- [x] Shared changes, invisible on `/`: `_landing/jobs.tsx` exports JOBS; `agreement.tsx` exports CLAUSES and takes an
      optional `aside`.
- [-] The Namuna "file" sheets of the landing's What we do are not on /new: the model card tells the same example.
      Kept in `_landing/yours-sheets.tsx`; ask the owner whether they should come back.

Verified (round 2):
- 2026-12-21: scoped tsc over app/new + _landing/jobs.tsx + agreement.tsx, exit 0.
- 2026-12-21: Chrome, /new on the dev server: jobs with the four clay people; card story learn -> tune -> deploy ->
  run; agreement with the guide; two doors (shared: prices, pack switch; own: the three bill lines, no figures);
  calculator Rs 42.00 at 500 a day; close with the owner. Console: no errors after a reload (the earlier ones were
  from files deleted mid-edit).
- 2026-12-21: 390px iframe: scrollWidth 390 = clientWidth 390. Fixed: the four places strip over the step title on a
  phone (more gap).

## Round 3 (owner, 2026-12-21): the last pixel art on the landing goes clay

Owner liked round 2 ("this new design is great"). Asked for prompts to replace: the hero valley, the Jawaf section's
pasal scene, and the model card's cube. Then other pages after the landing is done.

- [x] Prompts given in chat (hero wide + phone, Jawaf counter, cube open + tuned). Text never inside an image: the
      speech bubbles stay real HTML on top (readable, translatable, sharp), and the Boli mark is laid over the cube.
- [x] Wire them when the files arrive: hero on /new (sky colour sampled from the image's top row), Jawaf art (a prop on
      the landing's Jawaf so `/` is untouched), the cube as two images cross-faded by phase.
- [ ] Then the other public pages, one by one (owner's order).

Verified (round 3):
- 2026-12-21: webp: hero-wide 87 kB (1344x756), hero-phone 68 kB (756x1344), jawaf-counter 81 kB (1152x864),
  cube-open 15 kB, cube-tuned 11 kB. Sky colour sampled from the hero's top row: #d8e5ef.
- 2026-12-21: scoped tsc over app/new + _landing/jobs.tsx + _landing/jawaf.tsx + agreement.tsx, exit 0.
- 2026-12-21: Chrome /new: hero words on the clay sky, street and people at the bottom; the cube grey on Learn,
  glowing blue from Tune; Jawaf scene with "kati baje khulcha?", the Jawaf answer "bihana 10 baje!" and the QR on
  the blank stand. 390px iframe: hero-phone.webp chosen, scrollWidth 390 = clientWidth 390. No console errors.
- `/` unchanged: `Jawaf` takes an optional `art`; the landing passes none.

## Round 4 (owner, 2026-12-21): the hero comes alive

Two Veo clips arrived (paid credits): 4 s each, 1280x720 and 720x1280, with sound. People walk, so the last frame is
not the first - a loop would jump or ghost.

- [x] Encoded without sound: hero-wide.webm 303 kB / .mp4 558 kB, hero-phone.webm 294 kB / .mp4 526 kB (VP9 crf 34,
      H.264 crf 23 faststart). The stills are now each clip's FIRST frame (hero-wide.webp 69 kB, hero-phone.webp 62 kB),
      so the switch cannot jump; sky ground re-sampled #d8e6ee.
- [x] `app/new/hero-scene.tsx`: still first; the clip is fetched after `load` + idle, shown on `playing` (500 ms fade),
      plays ONCE and rests on its last frame; WebM where playable, else MP4; phone clip below 640px; none with reduced
      motion or Save-Data. Scroll: the scene drifts down 16% and grows to 1.06 as the hero leaves (transform only).
- [x] `public/_headers`: /clay/* cached a day in the browser, a week at the edge.
- [-] Gemini's sparkle mark on the shop counter is in the clip too; not removed (it is the maker's mark).

Verified: tsc exit 0; Chrome /new: still painted first, then hero-wide.webm playing (t 3.04 s, opacity 1), people
moved, no jump; scroll drift smooth; no console errors.

## Round 5 (owner, 2026-12-21): loop it, move it to `/`

- [x] The hero clip loops: at its end it fades (900 ms) onto the still beneath - the clip's first frame - then rewinds and
      shows again at once; it pauses off screen. A longer clip (about 15 s) with the new design is planned for later.
- [x] `/new` moved onto `/`: its files now live in `app/_landing/`; `app/new` deleted. Removed as replaced: the old
      `_landing/hero.tsx` (pixel valley), `jobs.tsx` (pixel vignettes; JOBS moved into the new jobs.tsx with a clay
      figure per job), `yours.tsx` + `yours-sheets.tsx` (STEPS moved into journey.tsx; the Namuna sheets go), and
      `pricing.tsx` (one card). `/` keeps its JSON-LD (services + FAQ) and its metadata; `/new` is a 404.

Verified (round 5):
- 2026-12-21: scoped tsc over app/page.tsx, app/_landing, agreement.tsx and app/design, exit 0.
- 2026-12-21: Chrome `/`: hero-wide.webm, sampled every 0.5 s for 12 s: plays 0 -> 4.0 s at opacity 1, fades to 0.06,
  restarts at 0.2 s at opacity 1, again at 10.5 s - a 5 s cycle with no jump. `/new` -> 404. No console errors.

## Round 6 (owner, 2026-12-21): the hero video is not clear

- [x] The clips are re-encoded from Gemini's 1280x720 / 720x1280 originals at near-source quality: the wide one upscaled
      to 1920x1080 with lanczos and a light sharpen (unsharp 0.55), VP9 crf 26 (1.26 MB) and H.264 crf 19 (2.0 MB); the
      phone one at its own size, sharpened, VP9 crf 27 (0.68 MB) and H.264 crf 19 (1.0 MB). Was crf 34 / 23 (about a
      third the bitrate). The stills are the new first frames (webp q88), so the loop dissolve still lands on the same
      picture. `CLAY.heroWide` and /products' scene are 1920x1080. The clip still loads after the page is idle, so the
      bigger file never delays the first paint.
- [-] Gemini's sparkle mark in the clips: tried subtracting it (it is shaded, not a flat white layer, so it leaves a
      ghost) and filling the counter column by column (leaves panel shapes); on the phone clip it sits on the walking
      schoolgirl. Left as is; the longer clip planned next should come without it.

Verified (round 6):
- 2026-12-21: frame at 2 s, old vs new side by side: paving, terraces and faces visibly sharper.
- 2026-12-21: Chrome `/`: currentSrc hero-wide.webm, 1920x1080; sampled every 0.5 s: plays to 4.0 s, fades to 0, restarts
  at 0.4 s at opacity 1. No console errors. Scoped tsc over app/_landing and the product pages, exit 0.
