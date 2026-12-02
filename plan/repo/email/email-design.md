# Boli's emails in Boli's look, plus the email rules

| | |
|---|---|
| **App / module** | `repo/email` (packages/email, packages/brand/scripts, apps/main/public/email, AGENTS.md) |
| **Status** | Done (real Gmail check after deploy) |
| **Opened** | 2026-11-30 |
| **Last updated** | 2026-11-30 |
| **Files** | packages/email/src/layout.ts, packages/email/src/templates.ts, packages/billing/src/reminders.ts (blocks only), packages/brand/scripts/email-art.mts, apps/main/public/email/*.png, packages/email/scripts/preview.mts, AGENTS.md |

## What was asked

Niraj, 2026-11-30, with a screenshot of the plain "Welcome to Boli" mail: "It should reflect how the UI, Dhaka arts, and
pixel things are there, so that the email also reflects those ... whatever email we are sending out ... change the design
to match our own platform ... and set a rule for if, in the future, we ever create email templates."

Picked: mark + Dhaka + pixel Himalaya in every mail; images hosted by the app (he left web vs main open - main chosen:
it sends almost every mail, and admin and jobs already know `MAIN_APP_URL`, so no new env key); everyday mails in
English only (the Jawaf claim stays Nepali + English).

## What "done" looks like

- Every mail (9 templates + broadcasts + renewal reminder) renders the new layout: the Boli lockup, a white card with
  a Dhaka strip on its top edge, Fraunces / Georgia headings, sky links, an ink button, a sky code box, a pixel
  Himalaya band above the footer, warm ground.
- Art is PNG at 2x in `apps/main/public/email/`, generated from the real brand components by a re-runnable script;
  every image has alt text and fixed width/height, and the mail reads fine with images off.
- A preview page with every mail side by side, opened in the browser in light (and Gmail-dark-inverted) view.
- AGENTS.md has an "Email" section; future templates must follow it.

---

## Tasks

- [x] **1. Art script** (`packages/brand/scripts/email-art.mts`): lockup, Dhaka strip, pixel strip -> PNG @2x.
  - Acceptance: three PNGs, sizes printed, opened and looked at.
  - Verified: `CHROME_BIN=<Playwright Chrome for Testing> npx tsx scripts/email-art.mts` (headless Chrome, one page per image, no sharp: brand has no sharp dep) printed logo 200x64, dhaka 1200x48, himalaya 1200x204; each PNG opened. Two fixes on the way: the lockup and the Dhaka svg needed their Tailwind sizes written out (no Tailwind in the page); the strip went from 12 to 24px (12 read as a border).
- [x] **2. Layout + blocks redesign** (`layout.ts`), asset base from `MAIN_APP_URL`.
  - Acceptance: every block keeps its signature; templates compile unchanged except copy tweaks.
  - Verified: same exports plus `link`, `divider`, `signoff`; scoped tsc packages/email src exit 0. Without MAIN_APP_URL the layout drops the images and writes "Boli" in the serif.
- [x] **3. Templates pass** (copy, preheaders, Jawaf claim divider, reminders' blocks).
  - Verified: welcome copy names Kura and the API; password-changed and renewal dates in Nepal time (fixed locale); Jawaf claim uses `divider` / `link` / `signoff` (no inline colours); reminder heading no longer double-escaped. tsc billing reminders exit 0.
- [x] **4. Preview** (`packages/email/scripts/preview.mts` -> one HTML file with every mail).
  - Acceptance: opened in Chrome; images-off view checked; 390px width checked.
  - Verified: preview of all 11 mails (9 templates, a broadcast, the renewal reminder) at 600 / 390 / Gmail-inverted, screenshotted with headless Chrome: Welcome, Confirm email, Sign-in code, Jawaf claim looked at - lockup, full-width Dhaka, sky code box, Devanagari in Georgia fallback, inverted column readable. Images-off: the no-MAIN_APP_URL path renders words only (alt text on every img). Not yet: a real Gmail send (owner, after deploy).
- [x] **5. AGENTS.md Email rules.**
  - Verified: AGENTS.md section 15 "Email" (one layout, tables + inline, PNG art from the script, light only, copy, escaping, hand-written text, preview + real Gmail check).
- [x] **6. Typecheck** packages/email (+ billing reminders) scoped.
  - Verified: temp tsconfigs: packages/email src exit 0, packages/billing reminders exit 0, packages/jawaf embed exit 0, packages/brand scripts/email-art.mts exit 0.

## Notes / decisions

- Gmail ignores web fonts and SVG: headings fall back to Georgia, art is PNG. Apple Mail shows Fraunces.
- `color-scheme: light only`; Gmail apps may still invert - art keeps a warm ground so inversion stays readable.
