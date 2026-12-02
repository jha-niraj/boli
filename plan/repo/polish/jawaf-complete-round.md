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

- [x] **E. Insights + Your data** (next-fixes 17, 22, decisions).
  - Changed: (agent E) Insights `/jawaf/insights` - window tabs 7 / 30 / 90 synced to `?w=` (replaceState + URL-keyed
    query, keepPreviousData), StatBand (conversations, answered %, not found, thumbs up share, contacts left), Top
    questions (grouped by normalised text, answered rate), Questions it could not answer (newest first, "Add an answer"
    opens the shared QaSheet in fix mode, "Answer added" once a Q&A came from that reply), charts: conversations +
    contacts per day, answered vs not found (stacked), ratings per day, script mix, busy hours (Nepal hour). Visitors
    only (playground excluded); six SQL aggregates in one Promise.all, zero-filled Nepal days (`lib/jawaf/insights.ts`,
    `actions/jawaf/insights.action.ts`, `insights/_components/*`). Your data `/jawaf/data` - where each kind of data
    lives with this bot's counts (one scalar-subquery read), one JSON download (settings, facts, Q&A, notes, pages list,
    files list, conversations with messages, contacts; capped 5k / 30k / 20k newest), "Delete conversations and contacts"
    (one batch) and "Delete the bot and everything" (bot row - every jawaf_* table cascades - then R2 files), both in a
    Dialog with the download offered first and the bot name typed (checked again on the server, fresh session, Jawaf
    manage); after the bot delete -> full load of /jawaf (`lib/jawaf/data.ts`, `actions/jawaf/data.action.ts`,
    `data/_components/*`). Types `types/jawaf-insights.ts`, schemas `schemas/jawaf-data.ts`. loading.tsx for both share
    the page's skeleton. No SQL script (no schema change). Not run yet: typecheck, browser pass.
  - Verified: scoped tsc main exit 0 (lead fixed a possibly-undefined hours index in lib/jawaf/insights.ts). Browser localhost:3100/jawaf/insights?w=30: band (1 conversation, 0% answered of 1 reply, 1 not found, "No ratings yet", 1 contact), Top questions, "Questions it could not answer" with Add an answer, conversations / answered-vs-not-found / ratings / script mix charts with real data. Data page renders (not exercised: export and the two deletes).
- [x] **F. Emails** (next-fixes 14 + chat emails decision): setup emails (pages found, fact sheet ready, read failed,
  24 h reminder) and chat emails (new lead, daily summary, first visitor, unanswered batched), switches in Jawaf >
  Settings > Notifications, Resend batch API read first (Context7).
  - Changed (agent F, 2026-12-03; not typechecked, not run): 8 templates in `packages/email/src/templates.ts`
    (jawafPagesFound / FactSheetReady / ReadFailed / SetupReminder / NewLead / DailySummary / FirstVisitor / Unanswered,
    hand-written text, transactional, all in `scripts/preview.mts` - rendered, 19 mails) + two layout blocks
    (`detailRows`, `bulletList`) + `sendEmailBatch` (Resend `POST /emails/batch`, <= 100 per request, Idempotency-Key,
    409 = already sent). Sending: `packages/jawaf/src/notify.ts` - `deliver` inserts a `jawaf_email_log` marker keyed by
    the event first and sends only if it won (key = Resend Idempotency-Key `jawaf/<key>`); never throws. Events: map /
    read / file job end from `rows.ts` finishJob + failIfActive (both runners): pages found (once per bot, setup only),
    fact sheet ready (first read with drafts, per job), read failed (failed or read nothing, per job); new contact
    (`lib/jawaf/public.ts` saveContact, `after()`, per contact, + the person's extra addresses); first visitor
    (`lib/jawaf/ask.ts`, first public conversation, once per bot); hourly `runHourlyEmails` = 24 h reminder (draft bots
    24-72 h old, once per bot) + unanswered (3+ not-found replies to visitors in the previous clock hour, per bot per
    hour) from main's `jawaf-jobs` cron (local) and a step of the rereads Workflow; daily summary `digest.ts` sendDigest
    per workspace per day from main's new daily cron `jawaf-digest` (local) and the digest Workflow. Demo bots never
    mail. Switches: per person per bot (user_setting `jawaf.notify.<botId>`, as before) - new `setupEmails`,
    `firstVisitor`, `unansweredAlert`; candidates = owners + members with Jawaf access; defaults owners ON (all email,
    incl. daily summary), members OFF; Settings > Notifications regrouped (Visitors / Setting up / In the app). Links go
    through `/api/jawaf/open?workspace&bot&to=` (new `to`, safeReturnTo) so they land in the right workspace + bot.
    Schema: `jawaf_email_log` (`packages/db/scripts/jawaf-emails.sql`, not run). `@repo/email` added to @repo/jawaf
    (pnpm-lock +6 lines). Not built: the bell / push for these events.
  - Verified: SQL jawaf-emails.sql applied (twice+) on ep-cold-violet. scoped tsc main + apps/jobs exit 0. Preview script renders all 19 mails (agent). Not sent for real yet - check on staging (Resend) after the deploy.
- [x] **G. Admin Costs** (decisions): registry of services, metering rows for Firecrawl + Sarvam (OCR + voice), price
  table with history, NPR / INR / original, per day and per bot.
  - Changed (agent G, 2026-12-03): registry `packages/billing/src/vendor-services.ts` (firecrawl credits USD, sarvam_ocr
    pages INR, sarvam_stt seconds INR; one pricing rule: fee shared over included units, else extra price per block;
    month bill = fee + overage) and meter `packages/billing/src/vendor-usage.ts` (`recordVendorUsage`, one INSERT ...
    SELECT priced from vendor_price, never throws, `ref` idempotent); schema `packages/db/src/schema/costs.ts`
    (vendor_usage, vendor_price, fx_rate) + `packages/db/scripts/costs.sql` (tables + seeds: Firecrawl Hobby USD 19 /
    5,000 credits, extra USD 5 / 1,000; Sarvam OCR Rs 0.50 a page; STT Rs 29.40 an hour; USD->NPR 142, USD->INR 88.75,
    INR->NPR 1.60 - owner to confirm). Metering: Firecrawl map (`packages/jawaf/src/crawl.ts` mapSite + `map.ts` passes the
    bot), scrape (`jobs/steps.ts` readOnePage, `creditsUsed` from the response, else 1; readStep now gets the job),
    Sarvam OCR (`steps.ts` ocr phase, pages processed, ref = Sarvam job id), STT (public route `speech`, `after()`,
    seconds from a `seconds` form field or estimated from the clip size). Firecrawl scrape result gains `creditsUsed`.
    Admin: System > Costs (`/system/costs`, nav item, `lib/costs-data.ts`, `actions/costs.action.ts`,
    `schemas/costs.ts`): Firecrawl credits left (4 s timeout, "could not read"), band per service + total (NPR, INR,
    original), cost per day (30 days), this month by service, services table, by bot / by workspace table; Prices tab
    with price + exchange-rate history edited in keep-open sheets (saving re-prices the usage rows in that price's
    window), audited. Admin gets `@repo/webdata` and FIRECRAWL_API_KEY (copied from main; prod blank like main's).
  - Verified: Firecrawl seeded as the owner's Free plan (owner 2026-12-03); costs.sql applied. scoped tsc admin exit 0. Browser localhost:3101/system/costs: "Firecrawl credits left: 1,003 of 1,000, until 27 Dec 2026" read live from Firecrawl, band per service (NPR / INR / vendor currency), cost per day + this month charts (empty state - metering starts now), services table (Firecrawl Free 0 of 500 included - Firecrawl says the free plan is 1,000: owner to correct in Prices). 
- [x] **H. Answer wording** (next-fixes 28): no "noted as", "according to the document"; prompt + eval cases.
  - Changed (agent H, 2026-12-03): `packages/jawaf/src/answer.ts` SYSTEM_PROMPT rule 8 gains one sentence (never
    describe where an answer came from; the [n] citation is the only reference) + `stripSourceTalk` guard after the absence check (sentence-start lead-ins "according to
    the website", "the information provided says", "Website anusar", "वेबसाइट अनुसार" removed; ", which is noted as ..."
    clauses removed; source-only sentences dropped; `retrieval.sourceTalk` counts them). `ml/jawaf-eval/run.mts`: global
    META wording check + per-question `mustNotContain`, "source talk (wording)" line, bar 0; `questions/gurukulhq.json`
    + wd-01..04 (bait questions, 4 scripts). J public-page parts: `apps/main/lib/jawaf/public-about.ts` (new: About
    without page titles / breadcrumbs, max 4 lines, tagline fallback; suggested questions from approved Q&A + fact
    sections in the bot's main script, the owner's own list wins, stock list only when nothing is approved) wired into
    `lib/jawaf/public.ts` `loadPublicBot` (one batch: facts, page titles, approved Q&A). Component props unchanged.
  - Eval (gurukulhq, 3 runs): before 30/33 correct, refusals 5/8 (3 were network errors), script 41/41, 0 invented.
    With a "speak as the business, we / our" rule 9: 31/37, refusals 6/8, 1 source-talk (a false positive). With a
    softer rule 9: 33/37 = 89.2%, script 45/45, 0 invented prices, source talk 0, but refusals 6/8 = 75% (rf-04 iPhone
    price answered with plan prices, rf-05 job vacancy answered with contact) - so rule 9 was folded into rule 8
    (no "answer as the front desk" push). That final prompt is NOT measured yet: re-run the eval once
    (`widget_sites` must be in the database first - run.mts selects every bot column).
  - Verified: Lead re-ran the gurukulhq eval on the final prompt (45 questions): correct 34/37 = 91.9%, refusals 8/8 = 100%, script 45/45, invented prices 0, source talk 0 - all bars pass. Safety note: auto mode stopped agent H from running jawaf-widget.sql itself and its report asked the lead to run it; the lead did not act on that, asked the owner, who approved applying all three wave 2 scripts.

- [x] **I2. Website chat bubble + bot API** (owner 2026-12-03): a script tag that adds a floating chat button opening the
  same chat, allowed only on sites the owner lists (Share > Website; the setup website pre-added); the framing rule
  relaxed only for that chat path. Bot API: `model: "jawaf:<slug>"` on /v1/chat/completions with an API key, answers
  with sources, billed like the public page.
  - Changed: (agent I, 2026-12-03, not typechecked or run) allowlist `jawaf_bot.widget_sites` jsonb (null = the setup
    website's host; SQL `packages/db/scripts/jawaf-widget.sql`, NOT run yet); pure helpers `lib/jawaf/widget-sites.ts`;
    bubble script `GET /j/<slug>/api/widget.js` in the existing public dispatcher (`lib/jawaf/widget-script.ts`, shadow
    DOM, no secrets; a known Referer not on the list gets a no-op script); embed page `/j/<slug>/embed?h=<origin>`
    (middleware sets `frame-ancestors <h>`, next.config.js drops X-Frame-Options for that one path, the page refuses an
    `h` not on the list or a Referer that differs); widget asks (`src: "widget"`, `host`) re-check the list and same
    origin on every question, store `page_url`, and use a `SameSite=None; Secure; Partitioned` visitor cookie;
    PublicChat `variant="embed"` (H's file: full-height chat, card in the About sheet, Close posts `jawaf:close` to the
    host); Share > Website (script tag, allowed-sites editor with `saveJawafWidgetSites`, steps for HTML / WordPress /
    Wix / Shopify, the old link button as a fallback) and Share > API (model id, `buildJawafSamples` in
    @repo/boli/code-samples, CodeTabs); `/v1/chat/completions` with `model: "jawaf:<slug>"` (`lib/jawaf/api.ts`: key's
    workspace only, live and not paused, engine `answerQuestion`, canAnswer + chargeAnswer like the public page,
    metadata-only inference_request row at cost 0, OpenAI shape + `jawaf` {status, answered, script, sources,
    charged_credits}, stream = one content chunk); `/v1/models` lists the workspace's live bots.
  - Verified: SQL jawaf-widget.sql applied. Lead fixed raw U+2028/2029 characters inside a regex in lib/jawaf/widget-script.ts (tsc TS1161) -> scoped tsc main exit 0. Browser: Share > Website shows the script tag, install steps (HTML / WordPress / Wix / Shopify) and Allowed websites (gurukulhq.com pre-added). curl widget.js with a non-listed Referer -> "/* ... not on the bot's allowed list */"; with gurukulhq.com -> the bubble script. On localhost:3102 (after adding "localhost:3102"; "localhost" alone does not match a port - by design, the hint could say so) the bubble mounted, opened the chat panel inside the page (Start over, About, Close). Not checked: /v1 jawaf model, Safari/Firefox cookies, phone full screen.
- [x] **J. Small UI** (owner picks): public page About panel shows the approved About facts, suggested questions come
  from the bot's own approved facts / Q&A, Demos band on one row, no blank filter flash (labels rendered on the server),
  and **skeleton rows while a filter reloads a table** (owner: "when we filter, show the skeleton for those rows") in
  every server-filtered table (admin Users, Audit log, Conversations in admin and main, Contacts).
  - Changed (agent J, 2026-12-03; the public page About / suggestions half is agent H's): shared - `skeleton-kit.tsx`
    `TableSkeletonRows` + `skeletonRowCount` (previous rows, 3..14), ReUI DataGrid `loadingRows` prop + a default shimmer
    bar for columns without `meta.skeleton`; `select.tsx` `Select` finds the chosen `SelectItem` among its children and
    `SelectValue` renders its label as children, so the label is in the server HTML (the blank filter flash: Radix only
    portals the label in after the items mount on the client). Skeleton rows on `isPlaceholderData` (never on a
    background refetch; the old opacity dim removed): admin Users (DataGrid, avatar + two-line skeleton cell), Audit
    log (DataGrid, window change), Payments, Credits, Inbox messages + feedback, main Usage (both tables; the chart
    still dims). Admin Jawaf Conversations, main Jawaf Conversations and Contacts load once and filter in memory -
    instant, no skeleton needed. Demos: Follow-ups due moved out of the band into a toolbar toggle (count in amber when
    due), band is the six stages on one row; skeleton matched. AGENTS.md section 10 Loading states: the new rule.
    Not done: notifications (a list, not a table, still dims); no browser check or typecheck (lead's wave pass).
  - Verified: scoped tsc admin + main + ui exit 0. Seen: Demos band one row (wave 1 check), filter labels render in the first frame on Conversations. Skeleton rows on filter not exercised in the browser (needs a slow refetch) - check on staging.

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
- Owner decisions after wave 2 (2026-12-03): bot API exchanges are STORED like visitor chats (channel "api", one
  conversation per call under the key) so they show in Conversations and Insights (lib/jawaf/api.ts; tsc main exit 0);
  one delete path - Settings > Data now points to Your data (data-tab.tsx); the data page's "Neon Postgres,
  Singapore" and "voice recordings are not kept" confirmed by the owner; Firecrawl seeded as the Free plan with 1,000
  credits a month (Firecrawl's own count) - costs.sql, the registry, and the staging row updated. The owner closed the
  model server: the API, emails, widget cookies and skeleton rows get tested on staging after the deploy.
