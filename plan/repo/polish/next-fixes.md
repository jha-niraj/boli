# Next fixes and updates (found on staging, 2026-12-03)

| | |
|---|---|
| **App / module** | `repo/polish` (all apps) |
| **Status** | Collecting |
| **Opened** | 2026-12-03 |
| **Last updated** | 2026-12-03 |
| **Files** | as listed per item |

## What was asked

Niraj, 2026-12-03, after the staging deploy: "check this on staging end to end ... long running things should go to the
workflow ... note down things as well, even small ones, so that we can fix and update it next ... in all the apps".
Each item: what was seen, where, and the likely fix. Nothing here is fixed yet; it becomes the next plan's task list.

## Items

### Build / platform

1. **`[auth] getSession failed: Dynamic server usage` floods the `next build` log** (main: /jawaf, /jawaf/knowledge,
   /jawaf/playground, /jawaf/share, /jawaf/setup; owner pasted the log). Not a runtime failure: during static
   generation Next probes each route, `headers()` throws its `DYNAMIC_SERVER_USAGE` bail-out, and
   `packages/auth/src/next.ts` `getSession` logs every error before rethrowing. Fix: rethrow Next's own control-flow
   errors without logging (`unstable_rethrow(err)` from `next/navigation` first, or skip when
   `err.digest === "DYNAMIC_SERVER_USAGE"`), in the shared auth package so main and admin both get it. Optionally
   mark the signed-in route groups `export const dynamic = "force-dynamic"` so the build does not probe them at all.
   Check admin and web build logs for the same line.

### Staging end-to-end check (Claude, 2026-12-03)

_(filled in below as the check runs)_

**Workflows (good):** all 8 Jawaf workflows are deployed on `boli-jobs-staging` (updated with today's deploy). Seen
running for real: `jawaf-map` (site map, 9 s per run), `jawaf-read` (the 20-page read). Checked with
`npx wrangler workflows instances list boli-jobs-staging-jawaf-<kind>` from apps/jobs.

2. **Admin > Demos > "Open in Jawaf" opens the wrong place.** It opens main as the signed-in person in THEIR OWN
   workspace ("No bot yet"), not the demo bot, which lives in the Boli Demos workspace. So a demo bot made in admin
   cannot get its pages picked and read from the demo flow. Fix: admins need a way into the house workspace from main
   (join it as a member, or a "switch to Boli Demos" link with the bot id), or let admin map + pick pages itself.
3. **"Re-read now" on a bot with no pages says "Read finished"** (admin All bots sheet, new demo bot, 0 of 0 pages).
   A read workflow ran and did nothing. Say "No pages picked yet - pick pages first" and do not start a job.
4. **Site map ran twice for one bot** (main setup, step 3 "Pick pages"): two `jawaf-map` instances 18 s apart
   (b8840bd7..., dcf3dd72...), and the page sat on "Finding pages ... a few seconds" for about 30 s. Likely the step
   starts a map on mount AND again on a re-render / refetch. Guard: one queued/running map per bot (reuse it), and the
   copy should not promise "a few seconds".
5. **New demo starts at stage "Sent"** (admin Demos) although nothing was sent. Default should be a "Building" / "Not
   sent" stage, or the stage list should start before Sent.
6. **Quality check needs a question set per bot slug** ("No question set for this bot yet. Write ml/jawaf-eval/...").
   The gurukulhq set is tied to `eval-gurukulhq` only; a second Gurukul bot cannot reuse it. Map sets by site, not slug.
7. **Pick pages: some rows show only a path** (`/aboutus`, `/demo`, `/features/ai`) - the map had no title for them.
   Fall back to a cleaned path ("About us", "Demo") and keep the path as the second line.
8. **Demos band and list ignore bots without a prospect**: `eval-gurukulhq` is a demo bot but Demos says "No demos
   yet" (it lists prospects). Either show house bots without a prospect, or say where they are (All bots > Demos).

### Flicker / layout shift (owner asked 2026-12-03 "did you notice kind of flicker")

Screenshots catch frames, not motion; these are the shifts seen between frames. Owner to add where else it shows.
9. **Jawaf sidebar bot switcher renders as an empty grey pill first**, then fills with "No bot yet" / the bot name - on
   every Jawaf page load (main). Seed it on the server (the layout already reads the session) or draw a skeleton the
   same size with the label shape, so it does not pop.
10. **Setup step 1: "That name is taken" pushes the Website field down** as you type the business name (main
    /jawaf/setup). Reserve the line's height (min-h on the hint row) so the fields below never move.
11. **"Finding pages" holds ~30 s, then the list pops in** (see 4).

### Setup progress and emails

12. **Read step shows no sign of a retry.** Firecrawl rate-limited the read (`jawaf-read` step 4: "Web page fetching is
    rate limited right now", 21 s); the Workflow retried on its own and went on (13, 16, 20 of 20 - the safety net
    works), but the page sat on "Reading 9 of 20" with nothing saying it was waiting. Show "Waiting a moment - the
    website reader is busy, we retry by ourselves" while a step is in retry.
13. **Draft progress label is one ahead of its counter**: "Drafting your fact sheet (3 of 7)" next to "2 / 7", then
    "(5 of 7)" next to "4 / 7". Use one number (the label counts the section being drafted, the bar the finished ones):
    say "Drafting section 3 of 7" and make the right side "2 done", or move both to finished-count.
14. **Emails during setup (owner, 2026-12-03: "email at the end and at each step, as the user may leave ... on 3 and 4
    would be good").** Proposed, kept short:
    - End of step 4 (read + drafts finished): "Your Jawaf fact sheet is ready to review" + button to Review. The long
      wait (minutes) where people leave. One email per read, not per section.
    - A read that FAILS or keeps failing (pages that could not be read, model offline for the drafts): what happened +
      what to do.
    - One reminder 24 h later if setup is still not finished (facts not approved / bot not shared).
    - Step 3 (finding pages, ~10-30 s) gets no email - the person is still on the page.
    - All through `@repo/email` with the new layout (AGENTS.md section 15), transactional, one per event (idempotent on
      the job id), sent from the job's finish step in the Workflow (not the browser), so it arrives even when the tab is
      closed. Owner to confirm the set before building.

### Jawaf: pages still to build (owner, 2026-12-03: "complete the functionalities for these ... very very well")

15. **Share (`/jawaf/share`) is a placeholder** ("Coming in this build"). Build it fully: going LIVE (draft -> live,
    with what is missing before it may go live: approved facts, at least one read source), the public link with copy,
    the QR poster (`/j/<slug>/poster` exists), the website widget script tag with install steps, and API access for
    the bot. **Today there is no way in the product to make a bot live**, so every public page is "page not found".
16. **Jawaf Home step 5 "Share your link" offers Copy link for a draft bot** - the copied link is a dead "page not
    found" page. Until Share exists the step must say "Go live first" and not copy a dead link.
17. **Insights (`/jawaf/insights`) is a placeholder.** Build: top questions, questions it could not answer (with "Add an
    answer" into Knowledge Q&A), thumbs up / down over time, conversations and contacts per day, script mix (Nepali /
    Romanized / English), busy hours - for one bot, windows named (AGENTS.md section 9). Reuse the admin Home chart
    pieces where they fit.
18. **Settings works** (Bot, Contact fields, Notifications, Data tabs) - check each tab end to end in the next round
    (save, reset, the Data tab's export / delete).
19. **The public "page not found" answers HTTP 200** (`curl -o /dev/null -w "%{http_code}"` on /j/<draft-slug> printed
    200 while the page says 404). A 404 page must send status 404 (search engines, uptime checks). Check `notFound()`
    in the (public-chat) route and the global not-found handling on OpenNext.

### Answer quality seen on staging

20. **Drafted "About" describes the wrong thing** for gurukulhq.com: it summarised the "Gurukul Yatra" field programme
    (a side project page) instead of the school software. The About draft should prefer the home and about pages over
    any other page.
21. **Price text loses a space**: "NPR30per student / month" in the drafted Prices and fees table (the answer itself
    said "NPR 30 per student", fine). Normalise "NPR30" -> "NPR 30" when drafting.

### What worked end to end on staging (2026-12-03, Claude)

- Main /jawaf/setup on gurukulhq.com: bot created, site mapped by the `jawaf-map` Workflow (248 pages, 20 ticked),
  20 pages read by the `jawaf-read` Workflow (survived a Firecrawl rate-limit by itself), 7 fact sections drafted by
  boli-chat through the Mac tunnel, 12 facts approved.
- Embeddings on Workers AI (admin health "Embedding server: Reachable, 516 ms").
- Playground: "School plan ko fee kati ho?" -> Romanized Nepali answer, NPR 30 per student a month and the NPR 54,000
  yearly minimum, cited "Prices and fees", 6.4 s.
- Admin: Home charts, People tabs, Conversations (the playground test listed under Channel > Playground), All bots,
  Demos create.
- Not checked: the public page answering a visitor (no way to go live - item 15), the widget, contacts left by a
  visitor, Kura on staging (owner checked it earlier: working).

### Full staging sweep (Claude, 2026-12-03, second pass)

Every page loaded in a signed-in frame and its text read (main 26 routes, admin 24 routes). All render; none shows an
error screen. Findings from the sweep:

22. **More Jawaf pages are placeholders** ("Coming in this build"): Conversations, Contacts and Your data (main), on top of
    Share and Insights (items 15, 17). Built: Home, Setup, Playground, Knowledge, Settings. Conversations (an inbox with
    the transcript, mark handled, thumbs), Contacts (leads with follow-up dates, export) and Data (where the data lives,
    export, delete) are needed before a business can run Jawaf for real.
23. **Admin quality check is driven by the browser, not a Workflow**: admin All bots > Run the quality check asks 3
    questions per call from the open page (`bridgeEval` -> `jobs.rpc().evalBatch`); closing the tab stops it, and the
    `jawaf-eval` Workflow (deployed) has 0 instances. A 41-question run takes minutes - by AGENTS.md section 5 it must be
    a job: start a `JawafEvalWorkflow` row, the panel polls the row, results kept on the row.
24. **Staging never runs the scheduled Jawaf jobs**: `jawaf-rereads` (weekly re-read) and `jawaf-digest` (owner digest
    email) are cron-started and staging has no crons (AGENTS.md section 4), so they have never run anywhere deployed.
    Add an admin "Run now" for each (System > Health) to test them on staging.
25. **Admin Health: "Database Healthy, 0 ms to answer"** - 0 ms is not a real round trip (cached or measured wrong).

### Not yet tested on staging (need an action that sends, uploads, pays or creates access)

- Sign up with email + the confirmation email (Resend), password reset email, Google sign-in on boli-app.gurukulhq.com.
- Profile photo upload (R2 signed PUT + the CORS rule) and showing it back.
- Jawaf Knowledge > Files upload (R2 + the `jawaf-file` Workflow) and a reindex (`jawaf-reindex`, "Train now").
- API: create a key, call `/v1/chat/completions` with curl, see it in Usage and admin Home's spend chart.
- Billing: buy credits with the eSewa test account (staging is test mode).
- Members: invite someone by email, accept on /join.
- Admin: Broadcasts "Send test" email, an announcement shown in main, a claim link for a demo bot, a credit grant.

### Action tests on staging (owner approved 2026-12-03: uploads, API key + curl, emails, eSewa)

- **API (passed):** created key "staging-check", called /v1/chat/completions from the page (key never left the browser):
  200 in 1.5 s, "Nepal ko rajdhani **Kathmandu** ho.", 33 tokens; streaming 200, 34 chunks, ends `[DONE]`; a wrong key
  -> 401 with a clear message; Usage shows the requests; key revoked after.
- **Upload + file Workflow (passed):** a .txt into Jawaf Knowledge > Files -> stored in R2 (signed PUT + CORS), read by
  `jawaf-file` Workflow in 4 s; playground "office hours and support phone?" -> answered from the file, cited, 6.7 s.
- **Quality check on staging (passed):** eval-gurukulhq 41 questions: correct 91%, refusals 100%, script 100%,
  invented prices 0 (same as local). (Browser-driven - item 23.)
- **Password reset email:** request sent to the owner's Gmail (HTTP 200) - owner to confirm it arrived and how the new
  design looks in Gmail.
- **Skipped, owner's call:** profile photo upload (it would replace the owner's real photo; the R2 + CORS path is the
  same one the file upload proved); member invite (needs an address); admin Broadcasts "Send test" (goes to the admin's
  own address boli@gmail.com - check whether that inbox is real); eSewa test payment (the owner enters eSewa's test
  account - payment credentials are not entered by Claude).
26. **A .txt "page" costs 2 credits** to read - check that matches the plan's price for files (a 3-line text file
    charged like a PDF page).
27. **Jawaf Home counts "21 sources read"** after the upload (20 pages + 1 file) - fine, but "sources" vs "pages" wording
    differs between Home ("sources") and setup ("pages"); pick one word.

## Decisions for the build round (owner, 2026-12-03, picker)

- **Build all Jawaf placeholders this round:** Share + go live, Conversations, Contacts, Insights, Your data.
- **Go live needs:** at least one source read + facts approved (checklist on Share shows what is missing).
- **Contacts:** status (New / Contacted / Won / Lost) + follow-up date + notes, CSV export, Call / WhatsApp buttons,
  assign to a workspace member (who gets a notification).
- **Your data:** two deletes - "conversations and contacts" (keep bot + knowledge) and "the bot and everything" (pages,
  R2 files, vectors, conversations); confirm dialog with the bot name typed; export offered first.
- **Setup emails:** fact sheet ready, read failed, 24 h reminder, AND step 3 pages found (owner chose all four).
- **Chat emails:** new lead at once; daily summary (jawaf-digest); first visitor ever; unanswered alert batched (3+ in an
  hour, max one per hour). All switchable in Jawaf > Settings > Notifications. Read Resend's docs for batch sending
  (Context7) before building; idempotent per event; transactional.
- **Build method:** waves of agents in separate files, Claude typechecks + browser-checks each wave, one commit per wave.
- **Admin Costs view** for every external service (price, how used, actual cost) - research in
  `research_notes/integration-costs-2026-12.md`, questions to the owner after it.

28. **Answer wording must read like the business talking** (owner: "is it referencing the notes and docs and saying
    oddly"). Seen: the file answer said "the phone number 01-5550100, which is noted as a test number" - it described
    the document instead of answering. Check the same questions in the playground AND as a real visitor on the public
    page once go-live exists, list odd phrasings ("according to the notes", "the document says", "[1]" placement,
    "noted as"), and tighten the system prompt + add eval cases that fail on them.
- **Admin Costs (owner, 2026-12-03):** start with Firecrawl and Sarvam only (both OCR and voice), built so a new
  service is one row in a registry + one metering call, never a redesign. Money shown in NPR and INR with the original
  currency beside it (exchange rates set in admin). Prices from a table edited in admin (System > Costs > Prices),
  pre-filled with list prices seen 2026-12-03, history kept so old months stay right. Research:
  `research_notes/integration-costs-2026-12.md`.
- **Re-reads:** only changed pages, every 2 weeks: Firecrawl `maxAge` 14 days (cached copy), re-read only pages whose
  sitemap lastmod or content hash changed; "Re-read now" stays manual and free.
