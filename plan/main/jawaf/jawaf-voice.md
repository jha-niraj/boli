# Jawaf voice: calls on Sarvam, reviewed by boli-chat, with bookings (Relay brought in)

| | |
|---|---|
| **App / module** | `main/jawaf` (+ `packages/sarvamai`, `packages/jawaf`, `packages/db`, `packages/boli`) |
| **Status** | Planned |
| **Opened** | 2026-12-17 |
| **Last updated** | 2026-12-17 |
| **Files** | `packages/sarvamai/src/{interactions,runtime}.ts`, `packages/db/src/schema/jawaf.ts` + `packages/db/scripts/jawaf-voice.sql`, `packages/jawaf/src/voice/*`, `apps/main/lib/jawaf/voice/*`, `apps/main/app/api/jawaf/[...path]` (dispatcher), `apps/main/app/(main)/jawaf/{playground,conversations,settings,bookings}`, `apps/main/components/jawaf/call/*`, public `/j/<slug>` + widget |

## What was asked

Niraj, 2026-12-14..17. Relay (`~/Documents/nirajjha/moonshots/relay`, the Sarvam voice receptionist "Priya" for a
dental clinic) was an experiment; "eventually we want the Jawaf to be this". Bring it into Boli: "use and experiment
with sarvam as well please for this inside the boli itself and then later replace that with the Jawaf ... copy most of
the things ... integrate this into the Jawaf as well as the knowledgebase of the Jawaf and onboarding". Build it
"properly and perfectly first"; it is experimental and not deployed to real customers soon.

Decided with the picker (2026-12-14..17):
- **Relay is frozen** as a reference; code is copied from it (internal app components only, not its landing / web).
- **Who answers on a call:** Sarvam's agent now, with the business's approved Jawaf facts; later one "ask Jawaf" tool
  once boli-chat runs on a fast GPU; later still our own ears and mouth (`plan/ml/swar/swar-study.md`, parked).
- **One shared Sarvam agent, facts per call** (owner: "should not create more agents ... experimental"). **Reuse
  Relay's agent** (indus.sarvam.ai, `Priya---Smi-1a883fa4-5db1`): rename it and make its instructions general, in
  Chrome on the owner's signed-in session (owner asked for this, 2026-12-17). This stops it working for Relay - accepted.
- **The model rule stays worded as it is** (experiment, not for real customers); the call review runs on **boli-chat**,
  not Haiku.
- **Market:** Nepal; callers speak Nepali (Saaras `ne-IN`). **Voice per bot**: Nepali text in a Hindi Bulbul voice by
  default, or English; the owner listens first.
- **Voice first:** the Practice call in the Playground and "Call us" on the public page and widget. Phone forwarding
  and Sarvam KYC later.
- **Calls live in Conversations** as a Call channel (transcript, recording, length, credits, review).
- **Bookings:** only for businesses that switch them on; **general bookings from Relay's slot engine** (services with
  a length, optional staff or rooms, hours, closures). **Hold by default**, staff confirm; a Settings switch lets Jawaf
  book directly when a slot is free ("control is in their hands").
- **Pricing:** free during the experiment, but every call records its credits: Sarvam minutes and cost, plus the
  boli-chat tokens of the review - "so that we know how to price the boli chat as well as later jawaf speak models".
- **Limits:** no public caps for now ("we will not be deploying it anytime sooner"); Relay's per-person start limiter
  on the proxy is copied anyway.

## What "done" looks like

- A Jawaf bot owner switches Voice on in Settings, picks the voice language and greeting, and presses **Practice call**
  in the Playground: the browser rings, they speak Nepali, the agent answers from that bot's approved facts in the
  chosen voice, they can talk over it, and hanging up shows the call.
- The same call starts from **Call us** on `/j/<slug>` and in the widget, as a visitor.
- Seconds after hanging up the call is in **Conversations** (filter: Calls) with the transcript, the recording, its
  length and its credits (Sarvam minutes + cost, review tokens + cost, total, "not charged during the test"); a little
  later boli-chat's review: a summary, follow-ups, and suggested knowledge landing in the existing Q&A suggestions.
- With Bookings on: the business sets services, staff / rooms, hours and closures; on a call the agent offers really
  free times, holds one (or books it, when the switch says so) and the booking shows on **Bookings** for staff to
  confirm, move or cancel; the caller is a contact, found again by phone.
- The webhook rejects a wrong signature, replays are idempotent, the agent key never reaches the browser.
- Scoped typecheck exit 0; one Chrome pass with a real Practice call; 390px with no sideways scroll.

## How it fits together

```
Browser (Playground / public page / widget)
  -> server action: call setup for this bot   agent ids (no key), agent_variables (business name, language, fact sheet,
       bookings on/off, a SIGNED call token), initial_bot_message (greeting), initial_language_name
  -> GET /api/jawaf/voice/runtime/...          our proxy to Sarvam app-runtime (key stays on the server) -> wss url
  <-> Sarvam agent via sarvam-conv-ai-sdk (Saaras ne-IN ears, LLM, Bulbul voice; talk-over from Relay)
       in-call tools -> POST /api/jawaf/voice/tool/<name>   free_times, hold_booking, leave_message
                        (bearer VOICE_TOOL_SECRET + the signed call token, so a visitor cannot aim them at another bot)
  -> hang up: the browser reports the interaction id -> the server fetches the call from Sarvam's analytics API
       (3 tries in the first seconds, again when Conversations opens) -> jawaf_call + conversation
  -> (phone deployments, later) Sarvam webhook -> POST /api/jawaf/voice/webhook, HMAC over timestamp.body
  -> jawaf_job "call_review" (boli-chat) -> summary, follow-ups, suggested Q&A, credits row
```
Facts from Relay (2026-12-14/15): **a browser call never fires a webhook** (webhooks belong to phone deployments), so
browser calls are fetched by interaction id; the SDK start message takes `agent_variables`, `initial_bot_message` and
`initial_language_name`; Sarvam PAYG was Rs 3.50 a minute plus telephony (to re-check); tool calls wait at most 10s and
read a `message` field; Relay's dev tunnel `relay-dev.gurukulhq.com` -> filter on 3199 -> 3100 is the same port as
Boli main, so it can carry Boli's tool paths once its filter allows them.
All new endpoints go through the existing `/api/jawaf/[...path]` dispatcher (no new route entries - Worker size).

## Notes and risks

- **Fact sheet size:** one shared agent means the business's knowledge travels as a call variable. It is built from
  approved facts + top Q&A, trimmed to a byte budget checked against Sarvam's variable limit (to measure); anything
  outside it becomes "I will take a message" (leave_message). Recorded on the call so we see what was sent.
- **Tool URLs** of the shared agent must be public: on this Mac that means the staging tunnel or a dev tunnel; noted
  in the agent config file, never a secret in the repo.
- **Sarvam rates** are read from Sarvam's pricing page during the build and kept in `@repo/boli` with the date seen;
  no invented numbers.

---

## Tasks

- [ ] **1. Sarvam package: calls and the browser runtime** - copy Relay's `interactions.ts` (call details, transcript,
  recording) and the app-runtime request into `@repo/sarvamai`; webhook signature helper (HMAC over `timestamp.body`,
  `safeEqual`, 5-minute window).
  - Acceptance: types exported from the package index; no key printed; unit check of the signature helper with a
    known vector.
  - Verified:
  - Done in code (2026-12-17), not yet checked: `packages/sarvamai/src/interactions.ts` (getInteractions /
    getInteraction from Relay + getRecording: GET .../recordings/<interaction id>, WAV bytes, null on 404, 60 MB cap),
    `runtime.ts` (startAgentCall -> { url, referenceId }, zod wss check, agentRuntimePath for the proxy's allow-list),
    `webhook.ts` (verifyWebhookSignature: Web Crypto HMAC-SHA256 of `timestamp.body`, `Sarvam-Signature` as
    `sha256=<hex>` or bare hex, `Sarvam-Timestamp`, 5 minutes both ways, safeEqual; signWebhook for the test vector),
    `shared.ts` (sarvamAgentScope from SARVAM_AGENTS_API_KEY / SARVAM_ORG_ID / SARVAM_WORKSPACE_ID / SARVAM_APP_ID,
    error names the missing ones), `index.ts` exports; package.json gains zod + @repo/crypto (pnpm install --offline
    run, lockfile +6 lines). Relay's knowledge.ts not copied (one shared agent, facts per call).
- [ ] **2. Data: voice settings, calls, bookings** - additive idempotent SQL `packages/db/scripts/jawaf-voice.sql` +
  Drizzle: on `jawaf_bot` voice on/off, voice language, speaker, greeting, bookings on/off, booking mode (hold |
  direct); new `jawaf_call` (bot, conversation, interaction id unique, source practice | public | widget, status,
  seconds, recording key, fact-sheet bytes, Sarvam minutes + cost micro, review tokens + cost micro, credits that
  would be charged); `jawaf_service`, `jawaf_resource`, `jawaf_hours`, `jawaf_closure`, `jawaf_booking` (status held |
  confirmed | cancelled | done | no_show, contact, call); `jawaf_follow_up`. Conversation channel value `call`.
  - Acceptance: script run twice on the staging database (owner's go-ahead on the picker first) with no error; every
    table carries the workspace id and its queries filter by it.
  - Verified:
  - Done in code (2026-12-17), not yet checked: `packages/db/src/schema/jawaf.ts` (jawaf_bot voice_enabled,
    voice_language, voice_speaker, voice_greeting, bookings_enabled, booking_mode; new jawaf_call, jawaf_service,
    jawaf_resource, jawaf_resource_service, jawaf_hours, jawaf_closure, jawaf_booking, jawaf_follow_up),
    `packages/db/scripts/jawaf-voice.sql` (same, plus btree_gist and the `jawaf_booking_no_overlap` exclusion constraint
    copied from Relay's appointment rule; not run), value lists in `packages/boli/src/jawaf.ts` (channel `call`, voice
    languages, booking modes, call sources / statuses / review statuses, resource kinds, booking statuses + live list,
    booking creators, follow-up statuses).
- [ ] **3. The shared agent, made general** - write `packages/jawaf/src/voice/agent.md` (instructions, variables, tool
  list, language rules) from Priya's; then in Chrome (owner's session) rename Priya's agent and replace its
  instructions, variables and tool URLs; agent id + key names into the env files (values by the owner, `pnpm env:check`).
  - Acceptance: the dashboard shows the new name and instructions; a test call from the Sarvam console greets with a
    variable value.
  - Verified:
  - Done (lead, 2026-12-17, Chrome on the owner's session), not yet checked by a call: `packages/jawaf/src/voice/agent.md`
    written; in Sarvam's v4 DRAFT the agent is renamed "Jawaf voice", input variables business_name, business_facts,
    bookings, booking_mode and call_token (call_token not in context) added, the greeting is general Nepali with
    translations regenerated, the instructions are replaced with the general text (chips for the variables, read back
    with the page text), max call length 10 minutes. NOT committed: Relay's five clinic tools are still attached
    until the three Jawaf tools exist (task 10); committing a version needs the owner's yes. Env key names still to
    add to the env files (values by the owner).
  - Owner, 2026-12-17: "Commit v4 now and then swap the tools ... hold the testing ... complete the build part".
    Done: v4 committed in Sarvam with the note "Jawaf voice: general instructions for any business, facts and settings
    per call through variables" (toast "Version committed"; the editor moved to a v5 draft). Relay's five tools are
    still attached in v4 (their address, Relay's tunnel, is down); the three Jawaf tools replace them in v5 (task 10).
    Local env: Relay's four Sarvam agent values copied into apps/main/.env.local only (not printed), a new
    VOICE_TOOL_SECRET generated; staging and production values stay empty for the owner.
- [ ] **4. Fact sheet, call setup + runtime proxy** - `packages/jawaf/src/voice/fact-sheet.ts` (approved facts + Q&A,
  trimmed, language-aware), a signed call token (bot id + expiry, HMAC), the call-setup action and the runtime proxy
  `/api/jawaf/voice/runtime/...` (session for practice, visitor cookie for public; Relay's
  start limiter; returns only `url` + `reference_id`).
  - Acceptance: sheet for the demo bot under budget; the proxy refuses another workspace's bot and a voice-off bot.
  - Verified: lead 2026-12-17: Practice call on Gurukul HQ (voice switched on in staging for the test) -> getJawafCallSetup 642 ms, a practice jawaf_call row with fact_sheet_bytes 329. Runtime proxy NOT reached (stops at the microphone, which only the owner grants). Found and fixed: a call cancelled before it reached Sarvam stayed in_progress; reportJawafCall now closes it as failed at once (checked: the next cancel wrote failed, 0 s). Test rows deleted.
  - Done in code (2026-12-17), not yet checked: `packages/jawaf/src/voice/fact-sheet.ts` (+ `voice/index.ts`, package
    export `@repo/jawaf/voice`): approved fact sections in order (each at most 40% of the budget) then approved Q&A
    (owner's first, newest), plain text, `VOICE_FACT_SHEET_BYTES` = 6000 UTF-8 bytes, returns { text, bytes, truncated }.
    `apps/main/lib/jawaf/voice/call-token.ts` (HMAC-SHA256 over `botId.workspaceId.callId.expiry`, VOICE_TOOL_SECRET,
    30-minute expiry, safeEqual), `types.ts` (the setup contract, browser-safe), `setup.ts` + `actions/jawaf-voice.action.ts`
    `getJawafCallSetup({ botId, source })` (practice: session + Jawaf view access + the current workspace's bot; public /
    widget: public, unpaused bot, the /j/<slug> visitor cookie, minted when missing; voice off or keys missing ->
    `{ ready: false, notReady }`; else a jawaf_call row in_progress with fact_sheet_bytes and `{ ready: true, callId,
    businessName, source, agent, variables, greeting, languageName }`), `proxy.ts` wired into the dispatcher as `GET
    /api/jawaf/voice/runtime/<callId>/orgs/<org>/workspaces/<ws>/apps/<app>/url?interaction_type=call` (the SDK appends
    its path to baseUrl, so the call id rides in the path, not a query). Same-origin, exact agent path, `call` only, the
    call row in_progress with no reference yet and under 3 minutes old, practice = the same signed-in user, visitor =
    the unguessable one-use call id (the visitor cookie is scoped to /j/<slug> and never reaches /api), Relay's
    in-memory limiter (6 a minute, 40 an hour per person), `startAgentCall`, reference id written once, `{ url,
    reference_id }` only. `voice/webhook` (POST, lib/jawaf/voice/webhook.ts) and `voice/tool/<name>` (404 until task 10)
    reserved. `sarvam-conv-ai-sdk` 0.0.42 in apps/main (pnpm install; it pulls the `node` peer package); six env key
    names appended empty to main's three env files.
- [ ] **5. Practice call in the Playground** - copy Relay's call machine, controller, browser, stage, talk-over and
  line into `components/jawaf/call/`, restyled to Boli (sky accent, pill controls); mic errors as designed states;
  one call per tab (Web Lock).
  - Acceptance: a real call from the Playground: rings, hears Nepali, answers from the bot's facts, talk-over works,
    hang up returns to the Playground with a link to the saved call.
  - Verified: lead: "Practice call" in the Playground header opens the sheet ("Call Gurukul HQ as a customer would"), waits for the microphone with its explanation, Cancel closes it. A real call: owner (microphone + Sarvam version committed).
  - Done in code (2026-12-17), not yet checked: `apps/main/components/jawaf/call/` - `call-machine.ts` (Relay's pure
    machine without the front-desk answer; a 4 s ring, then the agent picks up), `call-controller.ts` (no heartbeat;
    one `reportJawafCall({ callId, interactionId, referenceId })` when any set-up call is over, also when hung up at the
    microphone prompt), `call-line.ts` (Relay's SDK line: baseUrl = our proxy with the call id, `agent_variables`,
    `initial_bot_message`, `initial_language_name`; talk-over kept), `talk-over.ts`, `call-browser.ts` (mic, ring, Web
    Lock `boli-jawaf-call`), `call-stage.tsx` (Boli look: neutral card, sky dial and voice halo, pills; designed states
    for mic problems and not-ready; `mode` practice | visitor, no dashboard imports in the core). Playground:
    `practice-call.tsx` (right sheet, cannot close while the phone is in use) and a "Practice call" header action, or
    "Turn on voice in Settings" -> `/jawaf/settings?tab=voice` when voice is off; after the call "See this call" ->
    `/jawaf/conversations?call=<callId>`.
- [ ] **6. Saving the call (fetch after a browser call, webhook for later)** - the browser reports the interaction id;
  the server fetches the call from Sarvam's analytics API (Relay's `call-record.ts`, retries); `POST
  /api/jawaf/voice/webhook` (verify) does the same for phone calls later. Either way: upsert `jawaf_call` by
  interaction id, write the conversation (channel `call`) and its messages from the transcript, link or create the
  contact by phone, queue the review job.
  - Acceptance: a call from task 5 appears in Conversations by itself; a replayed webhook body saves once; a bad
    signature is 401.
  - Verified:
  - Done in code (2026-12-17), not yet checked: `apps/main/lib/jawaf/voice/save-call.ts` (saveCall: call token in
    Sarvam's agent_variables must name this call, interaction id set once (unique), status never back from completed,
    length / ended / caller phone (Sarvam's call context only) / raw, conversation (channel `call`) + one message per
    turn created with a conditional `conversation_id is null` claim in one batch (a lost race deletes its copy), a
    transcript arriving later is written once and the review set back to pending, contact found again by phone or
    created, Sarvam minutes per started minute x `SARVAM_VOICE_RATE` -> sarvam_billed_seconds / sarvam_cost_micro /
    credits_micro, vendor_usage row `sarvam_voice` keyed by the interaction id), `call-record.ts` (fetchAfterHangUp: 3
    tries 1.5 / 2.5 / 3 s; refreshBotCalls: up to 10 unsaved calls in one Sarvam request, calls never reported for 2 h
    marked failed, late recordings, stuck reviews restarted; copyRecording -> R2 `jawaf/<ws>/calls/<call>.wav` in
    after()), `call-cost.ts`, `webhook.ts` (handleJawafVoiceWebhook: 503 + variable name in the log when
    SARVAM_WEBHOOK_SECRET is missing, 401 on a bad signature, call found by interaction id / reference id / call token,
    same save, replay = no new rows), `apps/main/actions/jawaf-call.action.ts` (reportJawafCall - session or visitor
    cookie must be the caller; refreshPendingJawafCalls; getJawafCall; setJawafFollowUpDone; rerunJawafCallReview),
    `apps/main/schemas/jawaf-call.ts`, `packages/jawaf/src/voice/review-turns.ts` (both transcript shapes).
    The dispatcher wiring of the webhook is another agent's.
- [ ] **7. Call review on boli-chat + credits** - a `call_review` step in `packages/jawaf/src/jobs/steps.ts` (Relay's
  review prompt, rewritten general): summary, follow-ups, suggested Q&A into the existing suggestions; the credits row
  (Sarvam minutes x rate, review tokens x boli-chat price, marked not charged).
  - Acceptance: the review appears on the call within a minute on the Mac; numbers on the call add up from
    `@repo/boli`; admin Costs shows Sarvam voice minutes.
  - Verified:
  - Done in code (2026-12-17), not yet checked: job kind `call_review` (JAWAF_JOB_KINDS; source_id = call id, one
    active per call), step in `packages/jawaf/src/jobs/steps.ts` -> `packages/jawaf/src/voice/review.ts` (boli-chat via
    llm.ts completeJson, JSON schema, one stricter retry; frozen general prompt from Relay's: summary naming the caller's
    language, up to 5 follow-ups -> jawaf_follow_up (same words never twice), up to 5 unanswered general questions -> the
    agent's reply after that caller turn marked `answered=false, status='not_found'`, i.e. the EXISTING unanswered flow:
    Playground list, Insights > Unanswered, "Answer this" / fixJawafAnswer; the plain English question kept in the job
    cursor for the call sheet); outage retried 4 times with a growing wait then review_status failed + review_error;
    tokens in / out, review_cost_micro = costMicro(BOLI_CHAT), credits_micro = sarvam + review, charged stays false.
    `activeJobFor` skips call reviews (the Knowledge progress bar). App side `apps/main/lib/jawaf/voice/review.ts`
    queues it and, under JOBS_RUNNER=local, runs one slice in after(). Admin Costs: `sarvam_voice` in
    `packages/billing/src/vendor-services.ts` (INR 3.50 a minute) + its icon in admin costs-client.tsx.
    OPEN: under JOBS_RUNNER=workflow the kind needs `call_review` in packages/jobs/src/kinds.ts + a Workflow class and
    bindings in apps/jobs (not done; dispatch logs and the job stays queued). The INR->NPR 1.6 peg is in
    `SARVAM_VOICE_RATE`. No vendor_price seed row for sarvam_voice (the list price is used).
- [ ] **8. Calls in Conversations** - Calls filter, a call row (caller, length, status), the call sheet: transcript,
  audio player, review, follow-ups, credits, "Add to knowledge" on a suggestion; StatBand counts calls by window.
  - Acceptance: list + sheet in Chrome, skeletons match, 390px fits.
  - Verified: lead: Conversations band shows the Calls cell (0, 0 min, last 30 days) beside the others; no call saved yet to open.
  - Done in code (2026-12-17), not yet checked: `lib/jawaf/inbox.ts` joins jawaf_call onto each conversation
    (`call` brief: source, status, length, caller name / phone, review status) and counts calls started in the window;
    `types/jawaf-inbox.ts` + new `types/jawaf-call.ts`; the band gains a sixth cell "Calls" (count + minutes, last 30
    days; pressing it filters Channel = Call) and `conversations-skeleton.tsx` draws 6 cells; a call row shows the caller
    (name, phone, or "Test call"), "Call, m:ss" and "Call failed"; the sheet shows `_components/call-section.tsx`
    above the transcript (audio player on a 1-hour signed R2 link, review with Run again, follow-ups with Done / Reopen,
    "Questions it could not answer" with Add to knowledge = the Q&A sheet in fix mode, credits: Sarvam minutes + cost,
    review tokens + cost, total, "Not charged during the test"; polls every 4 s while the review is coming);
    `?call=<id>` opens the call (or waits for the refresh to save it); refreshPendingJawafCalls runs once on open.
    Transcript says "Could not answer" for a call's not-found reply.
- [ ] **9. Voice settings** - Settings > Voice: on/off, voice language (Nepali in a Hindi voice default | English),
  speaker with a "Hear it" sample (Bulbul), greeting, what the fact sheet holds (bytes used of the budget).
  - Acceptance: changes reach the next call's variables; the sample plays.
  - Verified:
  - Done in code (2026-12-17), not yet checked: Settings tab `voice` (`settings/_components/voice-tab.tsx`): "Take
    calls" switch; Language Select (Nepali in a Hindi voice, English); Voice Select of the 37 Bulbul v3 speakers
    (women / men groups, "Default (Shubh)" = null) with "Hear it" / Stop (`getJawafVoiceSample`: manage level,
    `textToSpeech` of the default greeting with the bot's name, hi-IN for Nepali, MP3 base64 back, nothing stored; no
    SARVAM_API_KEY -> a sentence naming it); Greeting Textarea (300, placeholder = `greetingFor` default for the chosen
    language); "What the agent knows": Progress of fact-sheet bytes / `VOICE_FACT_SHEET_BYTES`, a note when nothing is
    approved or when truncated, link to Knowledge. Save / Discard like Bot, toast "Saved". Files:
    `actions/jawaf-voice-settings.action.ts` (get / save / sample; session + `requireWorkspaceAccess("jawaf", view |
    manage)` + `loadBot`), `schemas/jawaf-voice-settings.ts`, `types/jawaf-settings.ts`, `settings/_lib/settings-data.ts`
    (server-only reads shared by the page and the actions), `packages/sarvamai/src/speakers.ts` (+ `./speakers` export,
    browser-safe; list from Sarvam's docs read 2026-12-17). OPEN: the speaker is saved but a call does not carry it yet
    (one shared agent; the SDK start message has no voice field we use) - the tab says so.
- [ ] **10. Bookings** - Settings > Bookings: on/off, mode (hold | book directly), services, staff / rooms, hours,
  closures; the slot engine generalised from Relay (`slots`, `hours`, `spoken-time`, business time zone Nepal);
  in-call tools `free_times`, `hold_booking`, `leave_message`; a Bookings page (list by day, confirm / move / cancel /
  done / did not come in a sheet; a busy time is refused).
  - Owner, 2026-12-17: a service with no staff or room may take several bookings at one time, up to its **"at the
    same time" limit** (`jawaf_service.at_once`, default 1), editable per service in Settings > Bookings; the free-times
    and booking code enforce it with a guarded insert. Staff and rooms never overlap (database rule).
  - Acceptance: on a call, asking for "bholi bihana" offers free times and holds one; it shows as held; confirming it
    works; two presses at once give one booking.
  - Verified: lead 2026-12-17 (build only; the owner holds testing): scoped tsc of all wave 3 files exit 0. Tool endpoint on localhost:3100: no bearer -> 401, bearer + bad call token -> 401 {kind: token}, unknown tool -> 404. Sarvam v5 COMMITTED with the three Jawaf tools (Relay's check_slots, book_appointment and change_appointment edited into free_times, hold_booking and leave_message so their stored auth stays - Boli's local VOICE_TOOL_SECRET now equals Relay's, not printed; cancel_appointment and lookup_caller detached), call_token added as an input variable (in context, plus a rule never to say it), optional fields made not required. Tool URLs: https://relay-dev.gurukulhq.com/api/jawaf/voice/tool/<name>. BEFORE a test call: the tunnel's gate (a small script from Relay's session on :3199) only passes /api/voice/...; it must also pass POST /api/jawaf/voice/(tool/[a-z-]+|webhook). Kura booking actions connected to the engine (lib/ai/actions-bookings.ts).
  - Done in code (2026-12-17), not yet checked: engine, in-call tools and the Bookings page (Settings > Bookings is
    another agent's). `apps/main/lib/jawaf/bookings/`: `nepal-time.ts` (plain; Asia/Kathmandu as a fixed +05:45,
    nepalDate / nepalMinutes / toInstant, sayDate / sayTime in English or Nepali words "बेलुका साढे 6 बजे"),
    `spoken-time.ts` (plain; Relay's readDate / readTime plus aaja, bholi, parsi, bihana, diuso, beluka, "3 baje",
    sadhe / sawa / paune, Nepali weekdays Romanized and Devanagari, "arko sombar", "N din pachhi", Devanagari digits;
    readPhone: 98/97 mobiles to 10 digits, +977 / 0 / Devanagari digits, else +international), `slots.ts` (plain finder:
    business hours, several spans a day, close 1440 = end of day, resource hours inside the business's, business and
    resource closures, resource_service capability, `at_once` for services with no resource, a grid of the service
    length in quarter hours 15-60, no hours at all = "no_hours"), `engine.ts` (server-only: loadBookingSetup one batch,
    loadBusy, freeTimes, holdBooking / bookDirect = ONE guarded insert in a batch: pg_advisory_xact_lock per bot +
    service, INSERT ... SELECT that writes only while overlapping live resource-less bookings < at_once and the same
    person at the same start of the same service is not there yet; a resource's clash is the exclusion error (23P01 /
    23505) -> the next free resource, then "taken"; a repeat returns the first booking with `already`; moveBooking and
    "back to confirmed" are one guarded UPDATE; setBookingStatus with `from` (JAWAF_BOOKING_MOVES in
    schemas/jawaf-bookings.ts), done / did not come only after the start; listBookings, bookingStats, getBooking,
    linkContactByPhone: calls create the contact by phone, staff only link an existing one), `page-data.ts`, `index.ts`.
    In-call tools `lib/jawaf/voice/tools.ts` wired in the dispatcher's POST `voice/tool/<name>` (free-times,
    hold-booking, leave-message; underscores accepted): bearer VOICE_TOOL_SECRET (safeEqual), the call token -> bot
    and call, bookings off / no hours -> "take a message", Relay's flat reply with every field present, a reply by 9 s
    whatever happens, Nepali day / time words when `language` is Nepali. Page `/jawaf/bookings` (ROUTES.jawafBookings,
    sidebar after Contacts, CalendarDays; always shown, an EmptyState with a link to Settings ?tab=bookings when off):
    StatBand (Today, Waiting for you, This week), tabs Today / Tomorrow / This week / All upcoming in `?tab=`
    (replaceState, skeleton rows while a tab loads), the bounded table, the keep-open booking sheet (Confirm, Move with
    DatePicker + free times, Cancel / Say no in a popover, Done, Did not come, Put it back, Open the call, Contact),
    Add booking sheet (confirmed at once). Actions `actions/jawaf-bookings.action.ts` (view to read, answer to change),
    zod `schemas/jawaf-bookings.ts`, types `types/jawaf-bookings.ts`. Not typechecked, not run.
  - Done in code (2026-12-17), not yet checked (settings part): Settings tab `bookings`
    (`settings/_components/bookings-tab.tsx`, `booking-sheets.tsx`, `week-hours-editor.tsx`): switch + mode radio cards
    ("Hold for the team to confirm" default, "Book directly when the time is free", one line each) with their own Save;
    Services (drag to reorder, saved at once; right sheet: name, minutes, price in rupees -> paisa, "How many at the same
    time" 1-500 explained, offered on / off; Delete only with no bookings, else turn off); Staff and rooms (drag; sheet:
    name, kind, services as checkboxes, own hours switch + week editor, takes bookings on / off, Delete only with no
    bookings); Opening hours (7 days, switch per day, TimePicker spans, up to 3 a day, "Save hours"; 23:59 stored as
    1440); Days off (upcoming only, Nepal date; sheet with DatePickers, who, reason; remove by ConfirmPopover). Lists in a
    bounded ScrollArea (max-h-48rem), divider rows, EmptyState. `actions/jawaf-booking-setup.action.ts` (get, settings,
    service save / delete / reorder, business hours, resource save / delete / reorder, closure add / remove; manage
    level, bot + workspace filters, batches for the replace writes, every write returns the whole tab),
    `schemas/jawaf-booking-setup.ts`. Page reads Voice / Bookings on the server only when opened on that tab;
    loading.tsx draws six tabs; tab skeletons in `tab-skeletons.tsx`.
- [ ] **11. Call us on the public page and widget** - the call component in visitor mode on `/j/<slug>` and in the
  widget when the bot has voice on.
  - Acceptance: a call from the public page saves with source `public`; the widget call works on a test page.
  - Verified:
  - Done in code (2026-12-17), not yet checked: `apps/main/components/jawaf/public/call-us.tsx` (`CallUs`: a "Call
    us" outline pill with a phone icon and "Talk to <business> now, in Nepali or English" in one row just above the
    composer; the call stage in visitor mode in a right sheet, `sm:max-w-md`, which leaves the strip on a phone; cannot
    close while the phone is in use; stage dropped after the slide-out; the press starts the call at once).
    `/j/<slug>?call=1` opens the sheet on arrival with a big "Start the call" button (a user gesture before any sound),
    and `?call=1` leaves the address on close so a refresh does not reopen it. `PublicChat` takes `call` (bot id +
    source); `page.tsx` passes source `public` and the embed page source `widget`, both only when
    `jawaf_bot.voice_enabled` (read off the row the page already loads; voice off = nothing shows). The widget hosts
    the call INSIDE its iframe (/j/<slug>/embed is a page of this app): widget.js already gives the iframe
    `allow="microphone"`, the page's `Permissions-Policy: microphone=(self)` allows the app's own origin, the call
    setup sets the partitioned visitor cookie for `widget`, and the runtime proxy is same-origin to the iframe.
    `call-stage.tsx`: visitor mode's outcome is a thank-you ("Thank you for calling <business>.", "Send again" if the
    report failed, no saving words, no dashboard link); practice mode unchanged. No session / rail / ROUTES imports.
    OPEN: Safari's third-party cookie rules in the widget iframe (the partitioned cookie) - if it is dropped,
    reportJawafCall cannot match the visitor and the call shows "has not reached <business> yet"; check on a test page.
- [ ] **12. Lead: typecheck, browser pass, commit via the picker**
  - Acceptance: scoped tsc exit 0; one Chrome pass (Playground call, Conversations, Bookings, Settings, public page)
    at desktop and 390px; no em / en dashes; commit offered.
  - Verified:

## Round 2 (owner, 2026-12-22): the first real call, on localhost

Owner: test on localhost first; "I will try this myself ... let me know". Lead prepares, owner calls, lead reads the
saved call and fixes.

- [x] **13. Localhost ready for a call** - main on :3100 with the voice env keys in `.env.local` (names only checked);
  the Sarvam agent's tool URLs (https://relay-dev.gurukulhq.com/api/jawaf/voice/tool/<name>) reach localhost: Relay's
  tunnel + gate running and the gate passing `POST /api/jawaf/voice/(tool/[a-z-]+|webhook)`; the bot's voice on with
  approved facts; bookings on with one service and hours.
  - Verified: lead 2026-12-22. main dev on :3100; `.env.local` key names: SARVAM_API_KEY, SARVAM_AGENTS_API_KEY,
    SARVAM_ORG_ID / WORKSPACE_ID / APP_ID, VOICE_TOOL_SECRET set (SARVAM_WEBHOOK_SECRET blank: a browser call is
    fetched after hang-up). Gate rewritten (scratchpad voice-gate/gate.mjs: only POST /api/voice/..., /api/jawaf/voice/
    tool/<name>, /api/jawaf/voice/webhook pass to :3100) + `cloudflared tunnel run relay-dev` (4 connections). Through
    the tunnel: /home 404, a tool without the secret 401 (reached the app). Gurukul HQ: Take calls on, 365 of 6,000
    bytes of approved facts.
- [ ] **14. Owner's practice call** - steps sent to the owner; after it: the jawaf_call row, transcript, recording,
  Sarvam minutes + cost, the boli-chat review (summary, follow-ups, suggestions), a booking hold if asked, all read back.
- [ ] **15. Fixes from the call, then Call us on /j/<slug> the same way.**
