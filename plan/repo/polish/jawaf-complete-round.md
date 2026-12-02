# Jawaf complete + staging fixes round

| | |
|---|---|
| **App / module** | `repo/polish` (apps/main jawaf, apps/admin, packages/jawaf, packages/email, packages/db, packages/auth) |
| **Status** | In progress |
| **Opened** | 2026-12-03 |
| **Last updated** | 2026-12-03 |
| **Files** | per wave below |

## What was asked

Niraj, 2026-12-03, after the staging end-to-end check: build every Jawaf page that is still "Coming in this build"
(Share + go live, Conversations, Contacts, Insights, Your data), fix everything found on staging
(`plan/repo/polish/next-fixes.md`, items 1-28 and the decisions at its end), add setup and chat emails, an admin Costs
view (Firecrawl + Sarvam first, extensible), and cheaper re-reads - "using multiple agents ... perfectly".

## What "done" looks like

- A business can set up a bot, go live from Share (checklist), share the link / QR / widget, read conversations, work
  its leads in Contacts, see Insights, export or delete its data - all on staging, no placeholder left in Jawaf.
- Every item in next-fixes.md is fixed or marked `[-]` with a reason here.
- Emails send from the background jobs, once per event, in the new design.
- Admin System > Costs shows Firecrawl and Sarvam spend per day / bot in NPR and INR with the original beside it.
- Scoped typecheck green per wave, one browser pass per wave, one commit per wave (picker), then the deploy commands.

## How it is built

Waves of agents on separate files; the lead (Claude) typechecks, checks in the browser and commits after each wave.
Schema changes are additive SQL scripts in `packages/db/scripts/` (run on the staging / local database only; production
is the owner's).

---

## Tasks

### Wave 1 (parallel)

- [x] **A. Share + go live** (next-fixes 15, 16, 19): go-live action with checklist (one source read + About approved),
  public link + copy, QR poster, widget script + install steps, API access; Jawaf Home step 5 never copies a dead link;
  the public not-found page returns HTTP 404.
  - Changed (agent A, 2026-12-03): `lib/jawaf/share.ts` (goLiveCheck = included pages / files with read_status 'read'
    + an approved `about` fact section, one batch; members notified in-app via `after()`), `actions/jawaf/share.action.ts`
    (getJawafShareState, goJawafLive with a conditional draft->live UPDATE, takeJawafOffline), `updateJawafBot` refuses
    `status: "live"` without the same check (setup's Go live), `types/jawaf-share.ts`, Share page rebuilt (go-live
    checklist with Knowledge > Pages / Files / Facts links + Go live; Live / Paused badge + Take offline ConfirmPopover;
    tabs Link / QR poster / Website with copy + open, QR + PNG / SVG + an iframe poster preview, an HTML button snippet
    with Plain HTML / WordPress steps) and its loading.tsx, Home step 5 says "Go live first" -> Share for a draft,
    `app/(public-chat)/j/[slug]/layout.tsx` calls notFound() above loading.tsx so a draft slug is a real 404. No SQL.
    Not built (missing in the product, plan jawaf-v1 task 9): the widget script route and the `jawaf:<name>` API model -
    the Website tab ships a plain link button and says the bubble comes next; no API tab. No audit row (main has no
    workspace audit log; admin's is admin-only).
  - Verified: scoped tsc main exit 0. Local: curl /j/gurukul-hq (draft) and /j/does-not-exist -> 404 (was 200). Share: checklist showed "Read at least one source" done and "Approve the About section" open with Go live disabled; after approving About, Go live -> "Gurukul HQ is live", public link with Copy / Open, Take offline. The public page answered a visitor (/j/gurukul-hq). Widget + API not built (see "Found during wave 1").
- [x] **B. Conversations + Contacts** (next-fixes 22 + decisions): inbox with transcript, thumbs, mark handled; contacts
  with status, follow-up date, notes, CSV export, Call / WhatsApp, assign to a member (+ notification).
  - Changed: Conversations (`/jawaf/conversations`, `?c=` opens one): band (conversations, answered %, not found, thumbs
    down, contacts left - last 30 days, exact per channel), search, Show (everything / needs attention / handled / not
    found / thumbs down / contact left) and Channel (all visitors by default, each channel, Playground tests) filters,
    bounded table, transcript in a swapping right sheet (messages, sources, script, time, ratings, contact card with
    "Open in Contacts", details) with Mark handled / not handled and "Fix this answer" opening the shared QaSheet.
    Contacts (`/jawaf/contacts`, `?c=` opens one): band (all, New, Follow up due, Won, Lost - cells filter), search,
    Status and Assigned filters, bounded table, sheet with Call (tel:), WhatsApp (wa.me, 977 added to 10-digit
    mobiles), Email, Open conversation, the visitor's fields with the bot's labels, status, follow-up DatePicker, assign
    to a member with Jawaf access (in-app notification to a new assignee), notes, Save changes; Export CSV in the header
    (server action, every contact, @repo/core/csv). Files: `lib/jawaf/inbox.ts`, `actions/jawaf/inbox.action.ts`,
    `schemas/jawaf-inbox.ts`, `types/jawaf-inbox.ts`, `components/jawaf/inbox-bits.tsx`, the two pages' `page.tsx`,
    `loading.tsx` and `_components/*`. Schema: `jawaf_conversation.handled_at / handled_by_id`,
    `jawaf_contact.assigned_to_id` (`packages/db/scripts/jawaf-inbox.sql`, not run yet). Contact status labels now
    Won / Lost (`packages/boli/src/jawaf.ts`; stored values unchanged).
  - Verified: SQL jawaf-inbox.sql applied twice on ep-cold-violet. scoped tsc main exit 0. Local: Conversations listed the visitor chat (Needs attention, 1 not found), the sheet showed the transcript + Not found tag + Answer this; Mark handled -> "Handled 3 Dec, 02:33 by Boli Tester Two". Contacts: a test visitor contact (Test Visitor / 9800000001) appeared as New; status Won + Save -> row Won, New count 0. The first Open press during page load did nothing (second worked) - watch.
- [x] **C. Setup + platform fixes** (next-fixes 1, 4, 7, 9, 10, 11, 12, 13, 20, 21, 27): getSession build-log noise,
  one site map per bot, honest progress labels and retry message, no flicker / layout shift, page titles from paths,
  About draft prefers home/about pages, "NPR 30" spacing, one word for sources.
  - Changed (agent C, not typechecked or browser-checked yet): (1) `packages/auth/src/next.ts` getSession skips the
    log for Next control-flow errors via `isNextControlFlow` (@repo/errors), still rethrows; (4, 11) one map per bot:
    `setup-pages.tsx` joins an in-flight map across remounts (module-level map by bot id), `lib/jawaf/jobs.ts`
    `mapSiteJob` reuses a map of the same address finished in the last 2 min (queued/running already joined by the
    partial unique index); copy "This can take up to a minute"; cause not proven from code - no double call in the
    effect itself, so the second instance came from a remount / reload / second tab after the first finished;
    (7) `lib/jawaf/words.ts` `titleFromPath` ("/aboutus" -> "About us", "/features/ai" -> "Features - AI"), path kept
    as line 2; (9) bot switcher: skeleton in the button's exact shape, no-bot row also 40px; (10) slug hint row
    `min-h-4`; (12) `JobProgress` strips " (retrying)" / " - waiting for Boli's model" from the label and shows
    "Waiting a moment - the website reader is busy, we retry by ourselves." (or Boli's model); (13) steps.ts draft
    label names the section ("Drafting your fact sheet - Prices and fees"), counter = finished, read->draft hand-off
    starts at 0 / 7; (20) `draft.ts` About context leads with the about page(s) then the home page (stored markdown,
    up to 6000 chars) before search hits, hint says "the business itself, not one programme"; (21) `spacePrice` on
    drafted price rows ("NPR30per student" -> "NPR 30 per student"); (27) `sourcesLabel` - Home says "20 pages and
    1 file read".
  - Verified: scoped tsc main + packages/jawaf exit 0. Knowledge Pages also uses titleFromPath now (lead). Seen in the pass: bot switcher shows a same-size skeleton while loading (no jump). Setup flow itself not re-run locally (needs a fresh bot + Firecrawl) - check on staging.
- [x] **D. Admin fixes + re-reads** (next-fixes 2, 3, 5, 6, 8, 23, 24, 25 + re-read decision): admins can open a demo bot
  in main (house workspace), no empty re-read, demo stage default, demos list shows house bots, quality check as a
  Workflow job, Run now for re-reads / digest, real DB timing on Health; re-reads 2-weekly, changed pages only.
  - Changed (agent D, 2026-12-03; not typechecked, not run): (2) Open in Jawaf: the admin's own account joins Boli Demos
    once (now audited), the panel names the account it opens as, and main's `/api/jawaf/open` sends a signed-in
    NON-member to /accessdenied (Switch account) instead of /jawaf in their own workspace - the likely staging cause
    (app signed in as another account than the admin's). (3) Re-read now / Retry failed refuse with no pages / no failed
    pages, no job. (5) stage "building" first + default (SQL `packages/db/scripts/jawaf-prospect-building.sql`).
    (8) Demos lists "Bots without a demo record" (house bots no prospect points at). (6) question sets matched by the
    bot's website host (`lib/jawaf-eval-sets.ts`). (23) quality check = an `eval` job row dispatched to
    JawafEvalWorkflow; the panel polls `pollJawafEval` and shows progress + rows from the row (reopen shows last run);
    the browser batch path is gone. (24) Health > Scheduled jobs: Run now for the re-read sweep and digest
    (`actions/jawaf/scheduled.action.ts`, workflow mode only, audited). (25) DB timing: performance.now around a
    nonce query. (re-reads) `rereadDays` 14; `queueReread` reads the sitemap (`packages/jawaf/src/jobs/sitemap.ts`) and
    re-reads only failed / no-lastmod / lastmod-newer pages (newer ones fresh, maxAge 0; others maxAge 7 d - Firecrawl
    caps maxAge at 7 days and still charges cached copies, Context7 docs); nothing due = no job; manual re-reads fresh.
  - Verified: SQL jawaf-prospect-building.sql applied twice. scoped tsc admin + apps/jobs + packages/jawaf exit 0. Local: Demos band has Building first, "Bots without a demo record" lists eval-gurukulhq; Health shows "Database Healthy, 360 ms to answer" (was 0 ms) and Scheduled jobs with Run now (disabled locally, workflow only). Eval-as-job and Run now to be checked on staging (JOBS_RUNNER=workflow).

### Wave 2 (after wave 1 is committed)

- [ ] **E. Insights + Your data** (next-fixes 17, 22, decisions).
  - Verified:
- [ ] **F. Emails** (next-fixes 14 + chat emails decision): setup emails (pages found, fact sheet ready, read failed,
  24 h reminder) and chat emails (new lead, daily summary, first visitor, unanswered batched), switches in Jawaf >
  Settings > Notifications, Resend batch API read first (Context7).
  - Verified:
- [ ] **G. Admin Costs** (decisions): registry of services, metering rows for Firecrawl + Sarvam (OCR + voice), price
  table with history, NPR / INR / original, per day and per bot.
  - Verified:
- [ ] **H. Answer wording** (next-fixes 28): no "noted as", "according to the document"; prompt + eval cases.
  - Verified:

### Close

- [ ] **I. Typecheck, browser pass, commits, deploy commands, staging re-check, Settings tabs checked end to end (18).**
  - Verified:

## Found during wave 1

- Agent A (2026-12-03): the website **widget** (chat bubble script route, domain allowlist, frame header change for
  that path) and **API access to a bot** (`jawaf:<name>` model on /v1) do not exist yet (jawaf-v1 task 9). Share ships
  Link + QR poster + a link-button snippet. Ask the owner whether they join wave 2.
- Browser pass (lead, 2026-12-03): the public page "About" panel lists raw page titles ("School Website & Public API -
  Gurukul > A website that isnever out of date") - needs a clean About summary; the public page's suggested questions
  are generic ("What courses do you offer?") not from the bot's knowledge; Demos band wraps 6 + 1 cells at 1512px;
  filter selects show blank for a moment while the page hydrates; unpdf "import.meta" webpack warning (existing).
