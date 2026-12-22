# Staging walk: every app, every page, one list of what is off

| | |
|---|---|
| **App / module** | `repo/qa` (web, main, admin) |
| **Status** | In progress |
| **Opened** | 2026-12-21 |
| **Last updated** | 2026-12-21 |
| **Files** | to be known from the findings |

## What was asked

Niraj, 2026-12-21, after deploying the clay pages to staging: walk all the apps properly, check that everything works
smoothly, note down everything that does not look good or does not work as it should, ask the questions in the middle
or at the end, then fix it all at once with 3-4 agents in parallel, verify again, and he deploys.

## What "done" looks like

- Every page of the public site (boli.gurukulhq.com), the app (boli-app.gurukulhq.com) and admin walked on staging,
  at laptop width and at 390px, with console errors read.
- One findings list below: each item with the page, what is wrong, and how bad it is.
- The owner's answers to the open questions recorded.
- Every finding fixed (or `[-]` with the reason), verified, typechecked, committed; the owner deploys.

## Open questions

- Signing in to the app and admin: Claude does not type passwords into a non-local site. Working assumption: the
  owner's Chrome is already signed in, or he signs in once in the walk tab.
- Web as one deployment (owner, 2026-12-21): keep the worker name `boli-web-staging` or rename to `boli-web` - asked
  in the picker at the end.

---

## Tasks

- [x] **1. Walk the public site** (desktop + 390px, console).
  - Verified: 2026-12-21, Chrome on boli.gurukulhq.com: every sitemap page opened and scrolled at 1456x836; a DOM check
    of all 20 pages (h1, alt, links, headings, description, og:image); 23 internal links fetched, none dead; all 20 in
    390px iframes, scrollWidth 390; no console errors.
- [x] **2. Walk the app** (signed in: Kura, Jawaf, keys, billing, settings; desktop + 390px, console).
  - Verified: 2026-12-21, Chrome signed in on boli-app.gurukulhq.com: 20 pages opened; a Jawaf playground question and
    a Kura message sent (both: the model is down); 13 pages in 390px iframes, scrollWidth 390; no console errors. The
    model host probed by status only: 530 / Cloudflare 1033 (tunnel has no connector).
- [x] **3. Walk admin.**
  - Verified: 2026-12-21, Chrome signed in on the admin staging worker: 11 pages opened, no console errors.
- [x] **4. Questions to the owner** (picker), answers recorded here.
  - Verified: answers, 2026-12-21:
    - Model: Claude started llama-server (detached) and the boli-mac tunnel on the Mac; boli-llm.gurukulhq.com answers
      401 without the key, 200 with it.
    - Remaining sky blue on the public site: all warm, like the landing (the Dhaka border and links stay the accent).
    - Blog, Guides, Changelog: write first posts now - drafted as `draft: true` for the owner to read before publishing.
    - Terms / Privacy: keep the draft note; fix only the bolihq.com link to the real site URL.
    - Web worker: keep `boli-web-staging` as the one web Worker; remove the unused `env.prod` and web's production
      deploy path.
    - Thin sections (owner: Jawaf "The problem" "is too thin", and the same on other pages): a clay picture each (owner
      generates from Claude's prompts) plus fuller cards.
    - Model down, Jawaf visitor: a busy note in the visitor's script plus the leave-your-number form; the owner sees it
      under Needs fixing. Not "I could not find that in our information".
    - Unfinished payments: expire after 30 minutes (shown Expired; a late success from the provider still credits).
    - Contact email hello@bolihq.com: keep for now (the domain is bought later).
    - About, Contact, Docs, Terms / Privacy heroes: clay; the owner generates the pictures now.
- [x] **5. Fix in parallel** (3-4 agents, by area), lead verifies and typechecks once.
  - Four agents: web look (warm panels, fuller thin sections, journey gap, pricing h2), web plumbing (one web
    deployment, no placement, og:image on every page, footer taps, three draft posts), model down (busy note, real
    model status in Kura / /models / admin Health, Kura mode chip), payments and charts (30-minute expiry, chart axis
    and colours, "-" in stat bands). Lead: the owner's five clay pictures (Gemini's sparkle strip cropped off the right
    and bottom) on About, Contact, Docs, Terms/Privacy heroes and Jawaf "The problem"; a TextDecoder type fix in
    packages/webdata/src/reader.ts that failed the jobs typecheck.
  - Verified: 2026-12-21, scoped tsc exit 0 for main (35 files), admin (9), web (21, then the 6 picture files) and
    apps/jobs (whole project). No em/en dashes, native controls, `any` or `void` promises in the diff. Chrome on
    localhost (staging database): web /jawaf "The problem" (picture + three fuller cards), "Who it is for", warm price
    panel, landing "What we do" (steps right under the heading), /about pains, /products cards, /about /contact /docs
    /terms heroes in clay; no console errors. main /kura: a Romanized message answered (model on); with the model
    stopped, the chip reads amber "Unavailable". Jawaf playground with the model stopped: the test clinic's questions
    stop at the retrieval gate as "Not found" (correct - its knowledge does not cover them), a Romanized one answered in
    Romanized; the model-failure branch (answer.ts catch -> JAWAF_BUSY, badge "Model unavailable", public chat busy
    note + form) checked by reading, not in a browser (the local account has no bot whose knowledge reaches the model).
  - Not verified in a browser: admin Health "Model" tile, payments "Expired" (agent reported it; not re-checked).
  - Pictures 6 and 8 arrived and are in: /clay/jawaf-who.webp (bottom cropped to 1280x648 so the hotel host keeps his
    arm) beside "Who it is for", /clay/enterprise-start.webp (1194x672) beside "How we start". Verified: scoped tsc
    exit 0; Chrome localhost /jawaf and /enterprise at 1512x812 and in 390px iframes (scrollWidth 390), no console errors.
  - Open: /clay/about-pains.webp not made yet (prompt 7); the slot renders nothing until it exists; older blog/guide drafts overlap the new ones;
    apps/web/scripts/content-text.ts hardcodes bolihq.com for llms-full.txt (fine while nothing is published).
- [x] **6. Commit** (asked), owner deploys.
  Verified: commit ce30585 (96 files); owner deployed all four Workers to staging 2026-12-22.
- [x] **7. Re-check on staging after the deploy.**
  Verified 2026-12-22: 17 web routes + 3 new pictures + /opengraph-image 200; /jawaf /about /contact /docs /terms
  /enterprise carry their clay pictures, og:image and no bg-sky-50; /jawaf "The problem" renders with its picture, no
  console errors. Admin System > Health: Model (boli-chat) tile "Answering, 289 ms". Main: Kura chip green, /models
  "Live", one Romanized message answered in Romanized Nepali in 3.7s through the tunnel and was metered.
  Found: /billing still showed a 17 Dec eSewa payment as "Waiting" - its payments come from `getBillingSummary`
  (apps/main/lib/platform/usage.ts), a second read agent 4 missed. Fixed: it selects `fulfilledAt` and maps the status
  through `displayPaymentStatus`. Admin needs no change (counts succeeded / failed only; Home's waiting count already
  uses the cutoff). Verified: scoped tsc on usage.ts exit 0. Needs `pnpm deploy:staging main` to show.

---

## Findings

- WEB
- W1 perf: web worker pinned to aws:ap-southeast-1 placement (cf-placement remote-SIN) though pages read no DB; TTFB 0.3-1.9s on cache HIT. Drop placement for web.
- W2 landing "What we do": large empty gap between the section head and the sticky steps stage (scroll ~1800).
- W3 landing products band: Jawaf / Kura / Models cards still sit on sky-blue panels and pixel-ish mocks; the owner asked to remove the blue.
- W4 landing pricing door: the credit pack card (1,050 credits) is a sky-blue gradient.
- W5 landing video: Gemini sparkle on the shop counter (known, left).
- W3b sky-blue panels remain beyond the landing: Jawaf price panel (Rs 0.50), Kura cost strip (Rs 0.0028), Products cards (Jawaf card sky gradient), Pricing free-plan card, About model/price box, Models boli-chat card header. Owner asked to remove the blue (landing round 2).
- W6 no og:image on /about /contact /terms /privacy /docs and every /docs/* page (share cards blank).
- W7 /pricing heading jumps h1 -> h3 (pack cards are h3 with no h2 above).
- W8 About, Contact, Docs, Terms/Privacy heroes still pixel art (company + reading pages next in the clay plan).
- W9 Blog ("first posts are being written"), Guides (no guides) and Changelog ("Nothing published here yet") are empty but in the menu and footer.
- W10 Terms/Privacy show "Draft - to be reviewed by a lawyer" and "[Company name]" placeholders to the public; terms link bolihq.com which is not live.
- W11 Contact shows hello@bolihq.com - is that inbox real? (site is on gurukulhq.com)
- W12 every page: about 17 tap targets under 24px tall at 390px (footer text links); minor.
- W13 phone 390px: no sideways scroll on any of 20 pages; no console errors on any page; 23 internal links, none dead.
- MAIN (boli-app.gurukulhq.com, signed in, dark theme)
- M1 P0: boli-chat is down on staging. Kura: "boli-chat - Unavailable, The model is resting". Jawaf playground: "What courses do you offer?" -> "I could not find that... Boli's model did not answer this time" in 0.8s although Services answers it.
- M2 status lies while the model is down: the composer chip shows boli-chat with a green dot; /models card says "Live". Should read the real health.
- M3 Jawaf playground: a model failure is shown as a "No answer" (knowledge gap wording "I could not find that in our information") - a visitor would be told the business does not know, when the model was simply down.
- M4 Billing: a Rs 500 eSewa payment from 17 Dec still "Waiting" 4 days later - a started-but-abandoned checkout never expires.
- M5 Usage: "Credits spent per day" chart is blank for 30 days while the By key table shows 10 Kura requests (0.01) - Home's chart does draw a bar on Dec 3; the usage chart draws none.
- M6 Home chart: y axis in 4 decimals (0.0000 ... 0.0008) and the one bar is grey, not the legend colour.
- M7 Conversations / Insights stat bands: "No replies yet" / "No ratings yet" sit in the number slot and wrap to two lines.
- M8 no console errors on any app page walked: home, kura, api, keys, billing, jawaf (home, knowledge, playground, conversations, contacts, bookings, share, insights, settings), models, usage, members, notifications, profile, settings.
- M9 phone: Kura composer mode chip cut to "Nor..." (Normal).
- M1 cause: the model host (LLAMA_BASE_URL, a gurukulhq.com hostname) answers Cloudflare 530 / error 1033 - the Cloudflare Tunnel has no connector. The model runs as llama-server on the Mac behind a tunnel (plan/repo/platform/inference-platform.md), so staging has no model whenever the Mac, llama-server or cloudflared is off.
- ADMIN (boli-admin-staging.shunyatechofficial.workers.dev)
- A1 System > Health says Healthy / every job moving while boli-chat is down: health never checks the model endpoint.
- A2 Payments: two eSewa payments stuck "Waiting" (17 Dec Rs 500, 24 Nov Rs 3,500?) - same as M4; Home "Needs attention" lists one.
- A3 Costs: "Usage cost per day" and "This month by service" charts empty while the service rows show NPR 1.42 used.
- A4 no console errors on: home, health, users, payments, jawaf bots, costs, analytics, inbox, financial, settings, demos.
