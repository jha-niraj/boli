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
- [ ] **4. Fact sheet, call setup + runtime proxy** - `packages/jawaf/src/voice/fact-sheet.ts` (approved facts + Q&A,
  trimmed, language-aware), a signed call token (bot id + expiry, HMAC), the call-setup action and the runtime proxy
  `/api/jawaf/voice/runtime/...` (session for practice, visitor cookie for public; Relay's
  start limiter; returns only `url` + `reference_id`).
  - Acceptance: sheet for the demo bot under budget; the proxy refuses another workspace's bot and a voice-off bot.
  - Verified:
- [ ] **5. Practice call in the Playground** - copy Relay's call machine, controller, browser, stage, talk-over and
  line into `components/jawaf/call/`, restyled to Boli (sky accent, pill controls); mic errors as designed states;
  one call per tab (Web Lock).
  - Acceptance: a real call from the Playground: rings, hears Nepali, answers from the bot's facts, talk-over works,
    hang up returns to the Playground with a link to the saved call.
  - Verified:
- [ ] **6. Saving the call (fetch after a browser call, webhook for later)** - the browser reports the interaction id;
  the server fetches the call from Sarvam's analytics API (Relay's `call-record.ts`, retries); `POST
  /api/jawaf/voice/webhook` (verify) does the same for phone calls later. Either way: upsert `jawaf_call` by
  interaction id, write the conversation (channel `call`) and its messages from the transcript, link or create the
  contact by phone, queue the review job.
  - Acceptance: a call from task 5 appears in Conversations by itself; a replayed webhook body saves once; a bad
    signature is 401.
  - Verified:
- [ ] **7. Call review on boli-chat + credits** - a `call_review` step in `packages/jawaf/src/jobs/steps.ts` (Relay's
  review prompt, rewritten general): summary, follow-ups, suggested Q&A into the existing suggestions; the credits row
  (Sarvam minutes x rate, review tokens x boli-chat price, marked not charged).
  - Acceptance: the review appears on the call within a minute on the Mac; numbers on the call add up from
    `@repo/boli`; admin Costs shows Sarvam voice minutes.
  - Verified:
- [ ] **8. Calls in Conversations** - Calls filter, a call row (caller, length, status), the call sheet: transcript,
  audio player, review, follow-ups, credits, "Add to knowledge" on a suggestion; StatBand counts calls by window.
  - Acceptance: list + sheet in Chrome, skeletons match, 390px fits.
  - Verified:
- [ ] **9. Voice settings** - Settings > Voice: on/off, voice language (Nepali in a Hindi voice default | English),
  speaker with a "Hear it" sample (Bulbul), greeting, what the fact sheet holds (bytes used of the budget).
  - Acceptance: changes reach the next call's variables; the sample plays.
  - Verified:
- [ ] **10. Bookings** - Settings > Bookings: on/off, mode (hold | book directly), services, staff / rooms, hours,
  closures; the slot engine generalised from Relay (`slots`, `hours`, `spoken-time`, business time zone Nepal);
  in-call tools `free_times`, `hold_booking`, `leave_message`; a Bookings page (list by day, confirm / move / cancel /
  done / did not come in a sheet; a busy time is refused).
  - Acceptance: on a call, asking for "bholi bihana" offers free times and holds one; it shows as held; confirming it
    works; two presses at once give one booking.
  - Verified:
- [ ] **11. Call us on the public page and widget** - the call component in visitor mode on `/j/<slug>` and in the
  widget when the bot has voice on.
  - Acceptance: a call from the public page saves with source `public`; the widget call works on a test page.
  - Verified:
- [ ] **12. Lead: typecheck, browser pass, commit via the picker**
  - Acceptance: scoped tsc exit 0; one Chrome pass (Playground call, Conversations, Bookings, Settings, public page)
    at desktop and 390px; no em / en dashes; commit offered.
  - Verified:
