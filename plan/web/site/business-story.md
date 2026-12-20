# The business story: /new landing and the Enterprise page

| | |
|---|---|
| **App / module** | `web/site` |
| **Status** | Done in code, deploy pending |
| **Opened** | 2026-12-21 |
| **Last updated** | 2026-12-21 |
| **Files** | `apps/web/app/new`, `apps/web/app/_landing/*` (read only), `apps/web/app/(public)/enterprise`, `apps/web/components/public/business/*` |

## What was asked

Niraj, 2026-12-21: the landing makes Boli look like a chat app ("Kura should not be the whole facade of the product").
The story should be deploying and running open models for businesses, small ones first, with the products (Kagaj, Swar,
Jawaf, Kura) under it. Someone who lands should know "what we are doing for them and how we can do and provide this".
- Build it at `/new`. **The current landing `/` stays exactly as it is.** Nothing good is removed; copy what works.
- Keep the design. If a section's design changes, it should be **the app section** ("Everything in one place").
- Keep pricing; add a small Enterprise link to **its own pricing page** saying how we deploy and what we do.
- Research first, ask about the story, then build.

## What the research says

Vendor pages read 2026-12-21 (Baseten, Fireworks, Together, Sarvam, Mistral, Cohere):
- **Two doors** everywhere: self-serve pay as you go, and "talk to us". Enterprise is a list of what you get, no number.
- **Deployment is a ladder**: shared -> dedicated -> your cloud -> your own building. Sarvam and Cohere name three
  options and put one plain line under each; those are the clearest pages.
- **They talk to engineers.** VPC, single-tenant, GPU-hours, reserved throughput: a shop or school owner cannot tell
  what they get. That is the gap for Boli: say it in plain words, from the business's side.
- Proof is logos, uptime figures and certificates. **Boli has none of these, so none may be shown or implied.**

Nepal, read at the source (pdftotext):
- **Privacy Act 2075, s.12**: consent to collect personal data; a body corporate may use it only for the purpose it was
  collected for; health, income and transaction details may not be given to anyone else without consent.
- **NRB Artificial Intelligence Guidelines, December 2025** (banks, finance companies, microfinance, PSOs / PSPs): a
  contract with an AI provider should cover data security, compliance and auditability; board approval and notice to NRB
  before outsourcing (5.3); audit logs (7.3); label AI content (7.1); explicit customer consent and an opt-out (8.3).
  The document says NRB "has issued" it; one secondary source calls it a consultation draft. **Status not confirmed.**
- Neither text was found to require data to stay inside Nepal. Do not claim it does.

## What we can say today (facts)

- Live: boli-chat (Gemma 4 E4B, 8,192 tokens), the OpenAI-compatible API, Kura. Jawaf: pilot. Kagaj, Swar: later.
- No customer has a deployment of their own yet, no rented GPU, no fine-tuned model released, no SLA, no certificate.
  Copy must read as an offer to work with a business, never as a record of having done it.

## Tasks

- [x] **1. Story decisions** (picker, 2026-12-21)
  - Hero "Your business, its own AI"; stage "taking on our first businesses"; all four places to run (shared, own run by
    Boli, their cloud, their server); Enterprise shows the parts of the bill, no figures.
  - Verified: answers recorded from the picker.
- [x] **2. `/new` landing** - `apps/web/app/new/`. Order: hero, jobs, how it becomes yours, where it runs, products
  (Jawaf first, Kura last), Why Boli, Jawaf, what we put in writing, API, a key in a minute, pricing, FAQ, CTA.
  Unchanged sections are imported from `app/_landing`. `/` only gained two optional props with today's defaults
  (`Pricing enterprise`, `ProductCards order`).
  - Left out of /new: the Kura showcase and the four "Who it's for" quotes (first-person lines read as testimonials on a
    page that sells to businesses); their pixel art is reused by the jobs cards.
  - Verified: `/new` 200 with `noindex, follow`; `/` has the same headings as before, its Enterprise link still goes to
    the contact form and nothing links to /new. Not in the sitemap.
- [x] **3. The app section redesigned** - `app/new/_sections/yours.tsx`: steps as a list on the left, one sample
  school's file on the right, pinned while scrolling on wide screens, stacked below lg. Drawn as paper, not as an app
  window, because the app has no such screen.
  - Verified: Chrome 1512x812, all four steps change with the scroll; pressing a step was not tried.
- [x] **4. Enterprise page** - `/enterprise` (noindex), linked from /new's Pricing and "Where it runs". Three lines of a
  quote and what moves each, the four places compared, how we start, promises, a bank panel from NRB's document, FAQ.
  - Verified: 200; sections seen at desktop and 390px.
- [x] **5. Scoped typecheck, browser pass**
  - Verified: tsc exit 0 (two copy / class edits after it, seen rendering); 390px iframes: scrollWidth 390 = clientWidth
    390 on both pages.

- [x] **6. Review round 1 and the move to `/`** (owner, 2026-12-21: "move this from new to the main landing page ...
  delete the new page as well"). Kept as they were: where it runs, products, Why Boli, Jawaf, the API.
  - "What we do" (`app/_landing/yours.tsx`, `yours-sheets.tsx`): a finance company's complaints instead of a school;
    steps are learn, tune, deploy, keep it running; the left side is one line that fills, the open step saying what you
    bring and what you get.
  - What we put in writing is drawn as the agreement (`components/public/business/agreement.tsx`), also on /enterprise.
  - "A key in a minute" plays once each time it scrolls into view (`key-steps.tsx`); reduced motion and the server draw
    the finished state.
  - Pricing tabs fill the card's width. No Rs 3,000 pack: a pack is a real price in Billing too and needs a bonus set.
  - Also: menu and footer (Enterprise first, Kura last), BRAND.description / announcement, share images, sitemap,
    llms.txt, the first FAQ answer, contact form hint, Enterprise JSON-LD. Removed: /new, and the landing's showcase,
    tour, who, products and faq files (ProductTour stays, /products uses it).
  - Verified: scoped tsc exit 0; `pnpm --filter web build` exit 0; on the built site every internal link 200, /new 404,
    / and /enterprise indexable and in the sitemap, Enterprise share image 200; Chrome 1512x812: steps follow scroll
    and a click, key steps hold their height while playing; 390px: scrollWidth 390 = clientWidth 390 on both pages.
- [x] **7. Review round 2** (owner, 2026-12-21: "I want this page on web as well: localhost:3100/billing", "the content
  here needs to be serious", "check the FAQs", "see if the main app also needs some update on the auth side")
  - `/pricing` on the site: the billing plans (PricingPacks, same @repo/boli packs), every price, a monthly calculator
    from the real token price, the Enterprise bill. Balance and payment stay in the app: they need a signed-in person.
    ROUTES.pricing now points there (menu, footer, landing link, sitemap, llms.txt, JSON-LD).
  - Valley bubbles: bus pass fee, model is live, kista?, orders sorted. Same art on the app's auth pages.
  - FAQs: the landing drops 4 credit / limit / SDK questions (now on /pricing); Kura's gains links, web search and
    working with Jawaf; both data answers say web searches go to an outside search service. Jawaf's are still right;
    calls are not mentioned because no real call has been tested.
  - App: auth panel line "Open models, run for your business."; sign-up states the free credits; search description;
    onboarding asks "What do you want help with?" with business choices and a "Business owner" role. Answers saved
    under the old choices stay in the database; a person who reopens /welcome picks again.
  - Verified: tsc exit 0 and `next build` exit 0 for web and main; every link on 6 site pages works; calculator 500 a
    day = Rs 42.00, 10,000 = Rs 840.00 a month (checked by hand); 390px: no sideways scroll on / and /pricing; sign-up
    and sign-in text read from the built app signed out. Onboarding screens not seen in a browser.
- [ ] **8. Deploy** - owner commits, then `pnpm deploy:staging all` (main, jobs and admin also carry earlier work).

## Owner to confirm

- The four clauses in `agreement.tsx` are commitments, above all "the tuned model and your data go with you" and "your
  data trains only your model".
- "Looking after it" on /enterprise promises someone to call when the model stops; "keep it running" promises a record
  of every answer and a version to go back to.
- [x] The four clauses: owner keeps all four (2026-12-21).
- [x] The bank panel: softer wording (owner, 2026-12-21) - "published in December 2025", and we check the current version
  with them. Whether the guidelines are final or a consultation draft is still not confirmed.
