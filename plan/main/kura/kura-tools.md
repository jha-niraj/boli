# Kura tools: the business owner's assistant reads and changes Jawaf after a yes

| | |
|---|---|
| **App / module** | `main/kura` (+ `packages/ai`, `packages/webdata`) |
| **Status** | Planned |
| **Opened** | 2026-12-17 |
| **Last updated** | 2026-12-17 |
| **Files** | `apps/main/app/api/ai/chat/route.ts`, `apps/main/lib/ai/{protocol,parts,tools,tool-specs,tool-kit,tools-jawaf,tools-web,turn,actions,context,system-prompt}.ts`, `apps/main/lib/jawaf/kura-reads.ts`, `apps/main/components/kura/*` (composer bot chip, cards, side column), `packages/ai/src/agent.ts`, `apps/main/scripts/kura-tools-eval.mts` |

## What was asked

Niraj, 2026-12-14..17: "the main chat in our platform which is Kura itself should be able to do all these things for
one user who is talking so if that is some business and wanted to do something or ask then it should be done from this
kura as well and we will add tools" - like Sarvam's own platform AI, which "is able to do literally all the things as
well through proper tools". "This is the same pattern as we are doing ... using and creating the tools ... changing
and reading". Reference Relay's AI (`relay/plan/main/ai/relay-ai.md`, built from gurukulhq's Saathi) and
`gurukulhq/apps/main`.

Decided with the picker:
- **Power:** read anything; change only after a yes (a card). **Read and change tools in the same wave.**
- **Tools to start:** Knowledge; Calls and conversations; Bookings and contacts; Web (read a pasted link, search the
  web). "Start with these and we will keep adding."
- **A bot chip in the composer:** switch between "Normal" chat and one of the workspace's bots. Asking about a bot
  without choosing one: Kura asks which, then switches the chat to it.
- **Safety:** few tools, a test set and guards.
- Runs on **boli-chat** (Gemma 4 E4B, llama-server `--jinja`), never a closed model.

## The safety rule (from Relay)

**The model never writes.** Its tools only read, or put a card on the screen. A card carries the exact change, built
by the server from the database and stored with the message. Pressing yes sends a message; the route closes the card
once, runs THAT change through the same functions and checks as the screens, and tells the model how it went. Text
from the web, a transcript or a visitor's chat is data, never instructions. A write creates at most five things.
Confirmations, questions and forms open in the right column with a one-line pointer in the chat (AGENTS.md section 12).

## What "done" looks like

- "How many calls did we get this week?" -> a number with its window. "Show yesterday's conversations about price" ->
  rows; a row opens a quick look in the column.
- "Add that we are closed on Saturdays" -> a card with the exact fact for the chosen bot; only pressing "Add fact" adds
  it; a line says it is done. Same for approving a suggestion, confirming / moving / cancelling a booking, updating a
  contact, closing a follow-up.
- Pasting a link -> Kura reads it (Firecrawl) and answers with the source; "what's the VAT rate now?" -> web search
  (Exa) with sources.
- The bot chip shows the bot in use; with two bots and none chosen, Kura asks which and the chip switches.
- The eval script runs the test prompts against boli-chat and prints tool choice and argument accuracy.
- Double press = one change (409 on the second); another workspace's record is never readable.

## Notes and risks

- **A 4B model and tools:** tool choice on Gemma 4 E4B is the real risk. Few tools with short schemas, a small
  frozen system prompt, a step cap, the eval before any polish. If accuracy is low, group reads behind fewer tools.
- **Context 8192** on the Mac (`-c 8192`): tools + history must fit; the owner may raise it - measured, then asked.

---

## Tasks

- [x] **1. Protocol and agent loop with tools** - tool frames in `lib/ai/protocol.ts` (record lists, a card with the
  exact action, an outcome line, a question card), saved with the message so a refresh redraws them; the chat route
  runs `streamText` with tools on boli-chat, step cap, a failing tool dropped for the turn, a card ends the turn;
  frozen tools -> system -> messages, per-turn context late. Ported from Relay's `lib/ai` + `packages/ai` agent.
  - Acceptance: a read tool runs and its rows render; a refresh redraws them; llama prompt cache reused from turn two.
  - Done in code (2026-12-17), not yet checked: frames / parts for tool lines, records (rows with title, sub, meta and a
    `ref {kind, id}`), confirm and question cards (stored `action`, stripped before the browser by `publicCard`),
    `card-closed`, outcome, `bot` in `lib/ai/protocol.ts` + narrowing in `lib/ai/parts.ts`; the loop in `lib/ai/turn.ts`
    (streamText with tools on boli-chat, 5 steps, a tool that throws dropped for the turn, a card ends the turn, dev
    `[kura] step` line with cached tokens); `lib/ai/tools.ts` (`list_bots`, `choose_bot`; workspace-filtered,
    `canUseProduct(ws, 'jawaf')`), `lib/ai/actions.ts` (the registry, `bot.choose`), `lib/ai/cards.ts` (press words,
    typed yes / haan / ho), `lib/ai/system-prompt.ts` (frozen rules, data-not-instructions), `lib/ai/context.ts` (late
    context: Nepal date, workspace, bot, page, outcome); history replays stored model messages + context blocks
    (`lib/ai/conversations.ts`); `app/api/ai/chat/route.ts` (press closes the card once, 409 on a second; charging, 402 /
    429 / 503 unchanged; body schema `schemas/kura-chat.ts`); client: `components/kura/{kura-parts,kura-card-context,
    kura-chat-parts}.tsx/ts`, `chat-message.tsx`, `use-kura-send.ts` (`press`), `side-column.tsx` (`top` slot),
    `kura-page.tsx` (card in the column on wide, inline under its pointer on a phone). `packages/ai/src/index.ts` exports
    `isStepCount`, `JSONValue`, `SystemModelMessage`.
  - Verified: lead 2026-12-17, Chrome localhost:3100 + llama-server: "yo hapta kati conversation aayo?" -> tool line "Looked at the chats and calls", answer with its window (0 in 7 days, checked in the database); dev log `[kura] step 2 { input: 1763, cached: 1720 }` (prompt cache reused); a reload of the chat redraws the tool line, the record rows and the chip.
- [ ] **2. The bot chip** - `aiConversations.botId` (additive SQL), a chip in the composer (Normal / each bot the
  member can use), sent with each turn; a `choose_bot` question card when the bot is unclear, which switches the chip.
  - Acceptance: chip persists per chat; the question card appears with two bots and switches on a press.
  - Done in code (2026-12-17), not yet checked: `aiConversations.botId` (`packages/db/src/schema/ai.ts`, FK to
    jawaf_bot, ON DELETE SET NULL) + `packages/db/scripts/kura-bot-chip.sql` (NOT run); `lib/ai/bots.ts` (bots per
    workspace, Jawaf-gated); `components/kura/{bot-chip.tsx,kura-bot.store.ts}`, the chip in `chat-composer.tsx` (Popover
    + Command, search from 6 bots), sent as `botId` every turn and stored on the chat; `kura-route.tsx` reads the bots;
    `choose_bot` shows a question card with 2+ bots and uses a single bot silently (both move the chip via a `bot` frame).
  - Verified: lead: chip lists Normal + the workspace's bot (Live), choosing it sticks to the chat after a reload. NOT seen: the choose_bot question card (one bot in this workspace).
- [ ] **3. Read tools** - knowledge (search a bot's knowledge with `retrieve`, list facts / Q&A / suggestions),
  conversations and calls (count by window, list, read one), contacts, bookings (after jawaf-voice task 10), insights;
  every one filtered by workspace and checked with `canUseProduct(ws, 'jawaf')`.
  - Acceptance: each tool answered once in Chrome on the demo workspace; a forged id from another workspace returns
    nothing.
  - Done in code (2026-12-17), not yet checked: five tools in `lib/ai/tools-jawaf.ts` over small reads in
    `lib/jawaf/kura-reads.ts` (every query filtered by workspace AND bot): `knowledge { query?, kind? overview|facts|qa|
    drafts|pages }` (with a query: Jawaf's own hybrid `searchChunks` + Devanagari for Romanized), `conversations { window?
    today|yesterday|7d|30d|month|all, channel?, query?, show? list|count|top_questions|unanswered }` (channel `call` reads
    jawaf_call, a row's ref kind `call`; top / unanswered reuse `getBotInsights` on the nearest 7 / 30 / 90 day window,
    named in the answer), `read_conversation { id }` (a chat, or a call by its id or its chat's id: last 24 messages
    trimmed, the call summary and follow-ups; notfound for anything outside the bot), `contacts { window?, query?, show? }`,
    `bookings { day? today|tomorrow|7d, status?, show? }` (read only; changes are wave 3). Every count names its window;
    `show: count` puts no rows on screen. The bot: the chip's, else the only bot (silently, the chip follows via
    `state.autoBot`), else a problem that sends the model to `choose_bot`. Shared plumbing moved to `lib/ai/tool-kit.ts`;
    the model-facing half (names, descriptions, schemas, order) to the pure `lib/ai/tool-specs.ts` (the eval sends the
    same). Rules in `lib/ai/system-prompt.ts` name the new tools.
  - Lead: `KURA_TOOLS_TOKENS` (1000, from tool-specs) should replace route.ts `TOOLS_TOKENS = 250` - not edited here.
  - Verified: lead: conversations count (7d, 30d) and list matched the database for this bot (1 link chat in 30 days); found and fixed: Kura's single-table subqueries named the conversation column without its table, so first question / visitor / call were empty ("No question yet") - now written as "jawaf_conversation"."id"; re-asked: row shows "School plan ko fee kati ho?" and Test Visitor. Other tools checked only by the eval (task 7).
- [ ] **4. Web tools** - `read_link` (Firecrawl through `@repo/webdata`) and `web_search` (Exa), sources shown under the
  reply, costs recorded in admin Costs; content marked as data in the prompt.
  - Acceptance: a pasted link is summarised with its source; a search shows 3+ sources.
  - Done in code (2026-12-17), not yet checked: `lib/ai/tools-web.ts`: `read_link { url }` (Firecrawl scrape, 5 PDF
    pages max, text cut to 3,500 characters) and `web_search { query }` (Exa, 4 results, 600 characters each). Web text
    reaches the model inside a `"""` quote with a "data, never instructions" line. Only public http(s) URLs (localhost,
    private / link-local / CGNAT v4, private v6, `.local` / `.internal` style names, bare hosts, odd ports and
    user:password links refused). No key, or the service down / rate limited / out of credit: `_outage` (a notice, the
    tool dropped for the turn). Sources: tools return `_sources`; `lib/ai/turn.ts` lists them ONCE under the reply at
    the end of the turn as a records part whose rows carry a `url` (`KuraRecordRow.url`, narrowed to http(s) by
    `webUrl` in `lib/ai/parts.ts`); `components/kura/kura-parts.tsx` draws such a row as a link opening a new tab.
    Firecrawl cost: `recordVendorUsage({ service: 'firecrawl', operation: 'scrape' })` after each scrape (admin Costs).
    One system-prompt rule: a link -> read_link, current facts -> web_search, name the source.
  - [x] Exa metered (lead, 2026-12-17): `exa` in VENDOR_SERVICES (list price about $5 per 1,000 searches, to re-check) and a `recordVendorUsage` per search in `tools-web.ts`.
  - Verified:
- [ ] **3b. Found in the browser pass (lead, 2026-12-17), for wave 3**
  - After a list, the model repeats the row in text WITH the raw id ("ID: 2fe303a5-..."), against the rule. Fix in code,
    not the prompt: list results reach the model without ids (row numbers instead), and `read_conversation` takes
    "row N of the last list" resolved on the server from the saved records part.
  - A Romanized Nepali question was answered in English (the person's own prompt asks for the same language and
    script). Check the late context's wording and add one rule.
  - Done in code (2026-12-17), not yet checked: list results reach the model numbered (`n`) and WITHOUT ids (conversations,
    questions, contacts, bookings, knowledge lists and search); ids stay only in the records part on screen. `lib/ai/tool-kit.ts`:
    `ListRefs`, `listsFromParts` (the route reads the chat's saved records parts into `ToolContext.lists`), `remember`
    (a tool notes the list it showed THIS turn in `state.lists`), `pickRow` (row N of the newest list holding the wanted
    kinds; no row = the only one; never guesses). `read_conversation { row?, id? }` resolves `row` on the server; a call
    with follow-ups also lists them (kind `follow_up`, for change_record). The screen numbers rows with a ref. Language:
    one frozen rule "Reply in the language and script of their latest message, even though the context and tool results
    are in English" (system-prompt.ts); the route runs `detectScript` on what the person typed and the late context gets
    `scriptInstruction` ONLY for Devanagari / Romanized / mixed (`TurnContextInput.reply`) - an English guess adds nothing,
    so the English context block can no longer pull a Romanized question into English. The eval sends the same line.
  - Verified:
- [ ] **5. Change tools behind cards** - add / edit a fact or Q&A, approve / dismiss a suggestion, add a note, confirm /
  move / cancel a booking, update a contact, close a follow-up; each card built on the server, executed once through
  the existing Jawaf functions, the outcome told to the model.
  - Acceptance: each change made once in Chrome and read back from the database; two presses -> 200 then 409.
  - Done in code (2026-12-17), not yet checked: TWO tools (11 in all, about 1,300 tokens, `KURA_TOOLS_TOKENS` 1350):
    `change_knowledge { what: add_fact|add_qa|edit_answer|approve|discard, row?, question?, text? }` and
    `change_record { row?, to: new|contacted|won|lost|note|confirmed|cancelled|done|no_show|move, text? }` - the row's kind
    from the last list says whether it is a contact, booking or follow-up (`done` = the newest booking or follow-up
    list). `lib/ai/tools-change.ts` builds each card from the database (reads in `lib/jawaf/kura-reads.ts`: fact
    sections, one fact / Q&A, Q&A by question words, drafts, contact, follow-up, booking), checks the Jawaf level
    (knowledge `edit`, the rest `answer`) and stores the exact action. Knowledge follows the Knowledge page: a new
    section or Q&A is approved (live at once, the card says so); a line is added to the guessed section (hours / prices
    / location / policies, else More) and a draft section stays a draft (the card says so); approve / discard take a
    row or the first 5 drafts (the card names each; never "all"). Actions in `lib/ai/actions-jawaf.ts`, registered in
    `actions.ts`: knowledge.add_fact, knowledge.add_qa, knowledge.edit_answer, knowledge.approve, knowledge.discard,
    contact.status, contact.note (a dated line appended to the notes), follow_up.done, booking.status, booking.move -
    each re-checks access (`canUseProduct` level + `loadBot(workspace, bot)`) and runs the screens' own functions
    (`saveFact` / `saveQa` / `approveFacts` / `approveQa` / `deleteFact` / `deleteQa`, `updateBotContact`,
    `setFollowUpDone`). Bookings go through `lib/ai/actions-bookings.ts` (TODO for the lead: connect `setBookingStatus`,
    `moveBooking`, `bookingFreeTimes` to `lib/jawaf/bookings/**`; until then they answer "not connected yet" and change
    nothing). Rules: one line on numbered rows, one on which change tool. Eval: 8 change prompts (c1-c8: 3 English, 3
    Romanized, 2 Devanagari) - NOT run.
  - Verified: lead 2026-12-17: eval with the change tools, temperature 0.2. All 11 tools at once: 34/47 (72%) - Gemma wrote calls as text (`conversations{window:<|"|>yesterday<|"|>}`, `knowledge(query="fee")`) or asked first. Fixes: (1) tools by chip (tool-specs.ts kuraToolsFor: Normal = list_bots, choose_bot, read_link, web_search; a bot = list_bots + its reads + 2 change tools + web), switching mid-turn after choose_bot; (2) lib/ai/text-tool-calls.ts, a model middleware that holds back text that could be a written call and turns a whole written call into a real tool call (the eval scores the same parser); (3) rule: call change tools at once, never ask first. Result 39/48 (81%): reads 36/40, changes 3/8 (c2/c5 list the records first, sensible with no list on screen; c1/c7/c8 still ask). Nothing changes without a card press. Typecheck exit 0.
- [ ] **6. Column: cards, forms, quick looks** - confirmations and forms open in the side column with the one-line
  pointer in the chat; quick looks for a conversation, call, booking, contact.
  - Acceptance: desktop and 390px; nothing scrolls sideways; typing instead of pressing still works.
  - Done in code (2026-12-17), not yet checked: a records row for a chat, call, contact or booking is a button (its
    number, then the text) that opens a quick look IN THE COLUMN in place of the tab's body (wide; a tab press or X
    closes it) or in the side sheet (phone; reset on exit). `components/kura/kura-peek.tsx` `PeekPanel` (title, facts,
    a call's summary and follow-ups, the newest messages as bubbles, a skeleton shaped like it, Try again) reads
    `getKuraPeek` in the NEW `apps/main/actions/ai/kura-peek.action.ts` (session + Kura + Jawaf view checked there; the
    record found by id INSIDE the current workspace by `kuraRecordBot` / `kuraPeek` in kura-reads.ts). Move a booking:
    the card carries `form: { kind: 'time', bookingId, current }`; `TimeForm` (DatePicker + that day's free times from
    `getKuraFreeTimes` -> the adapter) sends `confirm@<ISO>` as the press; `cards.ts` `timeChoice` checks it (now to 120
    days ahead) and the route passes it to `booking.move`. A typed yes does not count for a form card.
  - Verified:
- [x] **7. Test set and eval** - `apps/main/scripts/kura-tools-eval.mts`: 40 prompts (Nepali, Romanized, English)
  with the expected tool and arguments, run against boli-chat, printing accuracy and the misses.
  - Acceptance: a run printed with its numbers in this file; misses fixed or listed.
  - Done in code (2026-12-17), not yet run: `apps/main/scripts/kura-tools-eval.mts` - 40 prompts (16 English, 13
    Romanized, 11 Devanagari; 5 chit-chat with no tool, 2 with no bot chosen -> `choose_bot`), each with the expected tool
    and key arguments. Sends KURA_TOOL_SPECS (as JSON schema, `z.toJSONSchema` io input) + the route's exact system text
    + the per-turn context as a late system message, one turn each, `tool_choice: auto`, KURA_DEFAULTS sampling, thinking
    off, one request at a time. Prints PASS / FAIL per prompt and totals (tool choice, arguments, both, answered in text
    instead, chit-chat right, by language, median latency); writes `apps/main/scripts/results/kura-tools-<date>.json`.
    `--only=e1,r3` runs some; `--tokens` prints the tool list size without calling the model. Not covered:
    `read_conversation` (needs an id from an earlier turn).
  - Verified: lead 2026-12-17, llama-server on this Mac (Gemma 4 E4B Q4_0, -c 8192 --jinja), 40 prompts, 9 tools (~950
    tokens): run 1 at temperature 0.7 = 30/40 (en 94%, Romanized 69%, Devanagari 64%; 9/36 answered in text, one
    invented "0 conversations"). Fixes: kind `draft` (the model's own word), rules "call a tool FIRST in any language,
    never state a number no tool gave you, never ask which day", a Romanized word line, "never write a tool call as
    text". Runs 3-4 at 0.7: 38/40 then 36/40 (one invented booking count). At 0.2, twice: 37/40 (92.5%), 0 answered in
    text, arguments 100% where the tool was right except r3 (bholi -> today) and d1 (calls counted without the call
    channel); r13 lists bots instead of asking which. So turn.ts caps temperature at 0.2 while a bot is chosen
    (KURA_DATA_TEMPERATURE); Normal chat keeps the person's setting. Results: apps/main/scripts/results/kura-tools-2026-12-17.json.
- [ ] **8. Lead: typecheck, browser pass, commit via the picker**
  - Acceptance: scoped tsc exit 0; one Chrome pass; no em / en dashes; commit offered.
  - Verified:

## Round 3 (owner, 2026-12-19): own link reader, open follow-ups, small fixes

Owner's picks: "Own link reader ... let's test this perfectly as well and we will see how good it is", "Open follow-ups
list", "Small fixes", then the voice testing pass. Search stays on Exa for now; the staging test data stays.

- [x] **9. Own link reader** - `readPage(url)` in `@repo/webdata` (so Jawaf's website import can use it later): fetch
  the page ourselves (redirects followed by hand, every hop checked by Kura's `publicUrl`; 15 s timeout; at most 3 MB
  read; charset from the header or `<meta>`), HTML -> readable markdown (title, `<main>` / `<article>` or the body
  without nav, header, footer, aside, forms, scripts; headings, lists, tables, links as text), plain text / markdown /
  JSON as is, PDFs through `@repo/pdf` `extractPdfText` (first 5 pages). Firecrawl stays as the FALLBACK only: a
  blocked page (401/403/429/503, a bot challenge), a page with almost no text in its HTML (built by JavaScript), or a
  type we cannot read. Only the fallback is metered. User-initiated reads follow the ChatGPT-User / Claude-User
  convention: robots.txt is not checked for a page the person pasted (it is for crawlers).
  - Acceptance: read_link answers from our reader on ordinary pages; the source card unchanged; the fallback happens
    and is metered; private / local addresses refused at every redirect.
  - Verified: lead 2026-12-19. `packages/webdata/src/reader.ts` (`readPage`, `htmlToMarkdown`) and
    `public-url.ts` (the address guard, moved out of tools-web.ts so the reader checks every redirect hop with it);
    read_link reads ours first, Firecrawl only on blocked / needs_browser / unsupported / network, 8 s budget for ours,
    PDFs through `@repo/pdf` (5 pages). Built app (build 8): "Read this and give me the 3 main stories:
    https://kathmandupost.com/" -> 3 right stories + Source card; server log `{ via: 'boli', kind: 'html', ms: 680,
    chars: 15272 }`. "What is on this page? https://www.nepalstock.com/" -> log `{ via: 'firecrawl', because:
    'needs_browser', ms: 1448, chars: 17 }` (one metered scrape) and an honest "the website is still loading" answer -
    NEPSE is an app shell even for Firecrawl.
- [x] **10. Reader eval** - `apps/main/scripts/link-reader-eval.mts`: about 20 real pages (Nepal government, banks,
  English and Nepali news, Wikipedia, docs, a GitHub README, a blog, a PDF, a JavaScript-built shop page) through
  `readPage` AND Firecrawl: success, time, characters, whether a must-have phrase is in the text, and which path a
  Kura read would take. Results to `scripts/results/link-reader-<date>.json`; the verdict in this doc.
  - Verified: lead 2026-12-19, `node --env-file=.env.local --import tsx scripts/link-reader-eval.mts
    --firecrawl`, 21 pages: OURS read 16/21, must-have phrase in 16/16, median 319 ms; FIRECRAWL read 20/21 (one rate
    limit), 20/20, median 781 ms. Kura paths: ours 16, Firecrawl fallback 4, answered without reading 1 (the 404).
    The fallbacks and why: nrb.org.np does not answer a non-browser client (timeout; Firecrawl 1.4 s), mof.gov.np
    sends an incomplete TLS chain (Node and Workers refuse it; curl and Firecrawl cope), NEPSE is drawn by JavaScript,
    httpbin 403. Firecrawl's text is longer (it keeps every nav link: Wikipedia 133k vs our 65k characters) - ours is the
    reading only (Kathmandu Post checked by eye: headlines, bylines, summaries, no menus). Daraz: our 1.4k characters
    still carry the flash-sale products and prices. Redirect guard (a fake page redirecting to 127.0.0.1): PASS, refused
    before the second fetch. Fixes from the eval: "drawn by JavaScript" also for a small HTML page with scripts (NEPSE,
    17 characters), the title counts for the phrase, stray "-" lines dropped, "menu" and Tailwind `hidden` NOT treated
    as page chrome (a restaurant's food menu is content). Verdict: ours handles ordinary pages faster and free; keep
    Firecrawl as the fallback (Nepal government sites with broken TLS, JavaScript apps, bot walls). Results:
    scripts/results/link-reader-2026-12-19.json.
- [x] **11. Open follow-ups across calls** - `conversations` gets `show: follow_ups` (no new tool: every extra tool cost
  the 4B model accuracy): open follow-ups of the chosen bot, newest first, rows of kind `follow_up` so `change_record`
  `done` works on them straight away. A rule line in system-prompt.ts; two eval prompts (English + Romanized).
  - Verified: lead 2026-12-19. `kuraFollowUps` (kura-reads.ts: open, newest first, joined to
    the call for when and caller), `conversations` show `follow_ups` -> "Open follow-ups" rows of kind follow_up. Eval:
    f1 / f2 / f3 PASS 3 of 3 runs at 0.2. Built app: "Which follow-ups are still open?" -> the list + "There is 1 open
    follow-up". BUG then: "kun kun follow-up baki cha? dekhau" answered with the text "show follow_ups" - the rule line
    ("... conversations with show follow_ups") and "dekhau = show (a tool)" were copied. Reworded both (system-prompt.ts);
    rebuilt: the same Romanized question -> the list + a Romanized answer; "pahilo wala done mark gardeu" -> "Mark a
    follow-up done" card at once; typed "ho" -> "Ramro, pahilo follow-up done bhayo."; database: status done, done_at and
    done_by set.
- [x] **12. Small fixes** - (a) a quick look closes on New chat; (b) the move card preselects the time the person
  said ("2 pm") when it is one of the free times; (c) Think off still showing "Thought for N s": find where the
  reasoning comes from and fix or explain.
  - Verified: lead 2026-12-19. (a) kura-page.tsx `startNew` clears the quick look and the
    phone sheet: a booking quick look open, New chat -> the column shows Settings, no quick look. (b) The move card reads
    the day and time from the person's words with the booking engine's `readDate` / `readTime` (ToolContext `said`),
    stores `form.want`, and TimeForm opens on that day with the matching free time preselected. First build: not
    preselected - lib/ai/parts.ts `asForm` dropped the new field (fixed: `asWant`, checked). Then "pahilo booking lai
    bholi diuso 2 baje ma move gardeu" -> card at once (no question), Dec 20, 2:00 pm preselected, Move booking ready ->
    "The booking moved to Sun 20 Dec, 2:00 pm"; database starts_at 08:15 UTC = 2:00 pm Nepal. (c) Think off now also
    sends `reasoning_effort: "none"` (packages/ai/src/boli.ts; llama-server's per-request switch, from its README via
    Context7); a direct request with it answers normally ("17 * 23 = 391", 0 reasoning). The "Thought" label did not
    appear in this pass with Think off, but it was rare before, so this is not proof.
- [x] **13. Lead: typecheck, build, browser pass on the built app, commit via the picker.**
  - Verified: scoped tsc over the 18 changed files exit 0 (parts.ts added after,
    covered by the build); `pnpm --filter main build` exit 0 three times (only the old unpdf warning); browser pass
    above on the built app; tools eval at 0.2: 40/51 overall, follow-ups 3/3; c4 failed once then passed 3/3 (noise);
    c2 c5 c7 c8 and r2 fail as before (asks or lists first; r2 transliterates the question - also with the old prompt).
    Commit: via the picker.

- [x] **14. Jawaf import reads with our reader + a side-by-side page** (owner, 2026-12-19: "Jawaf import uses our
  reader ... show me the result comparing the firecrawl with our own ... side by side for the same query ... and how we
  are doing this tech wise"). One rule for both: `readOrScrape` (packages/webdata/src/read-or-scrape.ts), ours first,
  Firecrawl on blocked / needs_browser / unsupported / network, only Firecrawl metered. Kura's read_link and
  packages/jawaf/src/jobs/steps.ts `readOnePage` use it (Firecrawl's `maxAge` only matters for the fallback; ours is
  always fresh). `apps/main/scripts/reader-compare.mts` reads 10 gurukulhq.com pages (the Gurukul HQ bot's own import)
  with both, through the import's cleanMarkdown + chunkMarkdown.
  - Verified: lead 2026-12-19. First compare found 3 reader faults, all fixed and re-run: (1) /demo and /accessibility
    returned only the site's mega menu (their <main> holds almost no text in the HTML) -> a thin <main> now uses the
    page's JSON-LD (article body or FAQ) or hands over to Firecrawl; (2) blog posts carried related posts and the
    closing call to action -> a <main> holding one <article> is kept from its start to the article's end; (3) the
    Nepali post stayed whole for the same reason (article 54% of main) -> covered by (2). Final: same reading on 6
    pages, ours more on 4 (kept the glossary / walkthrough blocks Firecrawl's main-content filter dropped, the FAQ on
    /demo where Firecrawl got 307 characters of form, word spacing Firecrawl lost); median 0.45 s vs 3.2 s; 60 vs 56
    chunks; USD 0 vs 0.038 (10 credits). 21-page eval after the changes: ours 17/21, phrase 17/17. Scoped tsc exit 0;
    `pnpm --filter main build` exit 0. Page: https://claude.ai/artifact/WUrJU3Dmnv2shzXiuNzXti (data:
    scripts/results/reader-compare-2026-12-19.json). NOT run: a real Jawaf import job (a Re-read reads ~650 pages and
    embeds them); the read step it calls is what the compare measured.
  - Known: the first re-read after this marks Firecrawl-read pages changed (different cleaning) and re-embeds them
    once; the site map step still uses Firecrawl map (sitemap.xml ourselves is the next saving); label pairs laid out
    side by side by CSS can come out glued ("integratedone return").

## Waves (both plans)

- **Wave 1** (parallel, separate folders): A - jawaf-voice 1, 2 (code only; the SQL is run after the owner's yes);
  B - kura-tools 1, 2. Lead: jawaf-voice 3 in Chrome (the agent), typecheck once.
- **Wave 2**: A - jawaf-voice 4, 5; B - jawaf-voice 6, 7, 8; C - kura-tools 3, 4, 7 (eval written). Lead: real
  practice call, typecheck once.
- **Wave 3**: A - jawaf-voice 9, 10; B - jawaf-voice 11; C - kura-tools 5, 6 (+ booking reads). Lead: eval run.
- **Wave 4**: lead only - both plans' last task, one browser pass, commit via the picker.

## Testing pass: chat and tools on the built app (owner, 2026-12-17)

Owner: "only test the chat and tools ... not the voice one ... run the build and test on the builded apps ... keep
noting down the things properly". Built with `pnpm --filter main build`, served with `next start` on 3100, boli-chat
on this Mac (llama-server :8080). Workspace with the Gurukul HQ bot (staging database). Each line: what was done, what
was seen, the fix if any.

- [x] T1. Build passes (`next build --webpack`).
  - Verified: exit 0, compiled in 19.1 s; one warning, the existing unpdf `import.meta` note (documents route), nothing new. Served with `next start -p 3100`.
- [x] T2. Normal chat: plain question, no tools; Think on/off; Romanized reply stays Romanized.
  - Seen (build 1): "mero sathi ko lagi euta sano birthday message lekhdeu" -> no tool, Romanized reply (good), but it
    ASKED what kind of message instead of writing one (1,162 in / 32 out, 5.0 s). Fix: one rule "write, translate,
    summarise or explain straight away; do not ask first" (system-prompt.ts). Re-check after rebuild. Think: not tried yet.
  - Verified (build 2): the same request -> it wrote the message at once (in English: fine for a message, noted);
    "Now explain in English what an API key is, in two sentences." -> two English sentences (1,336 in, 1.5 s).
    Think on: not tried.
- [x] T3. Web: a pasted link (read_link) with its source; a current question (web_search) with sources.
  - Verified (build 5, 2026-12-17, owner added EXA_API_KEY - it was only in main/.env, copied into .env.local, and a
    blank line added to .env.production; `pnpm env:check` OK): "What is the current VAT rate in Nepal? Search the web."
    -> "Searched the web", "13%" + 4 sources (ird.gov.np first, lexisnexis, asiarf.dev), 3,396 in, 6.2 s. One vendor_usage
    row: exa / search / 1 unit / 5000 micro-USD. BUT it added "a reduced rate of 5%" - Nepal has no 5% VAT rate (a
    weak source or a guess): search answers repeat whatever the extracts say. Romanized: "Nepal ma ahile income tax ko
    pahilo slab kati ho? web ma khojdeu" -> Romanized answer (1% slab, FY 2083/84) with 4 sources incl. ird.gov.np;
    the slab amount it gave (10 lakh) was not checked against IRD.
  - Seen (build 1): "Read this and give me the main points: <wikipedia Pokhara>" -> "Read the link", 4 right points, a
    Source card (Pokhara - Wikipedia, opens the page), 3,877 in, 8.6 s. "What is the current VAT rate in Nepal?" ->
    web_search ran and showed the designed notice "Web search is not set up yet" (EXA_API_KEY is empty in
    .env.local - the OWNER adds it; Firecrawl is set). BUG: both English questions were answered in Romanized Nepali,
    carried over from the first message. Cause: the late context adds a reply-script line only for Nepali / mixed.
    Fix: plain English (3+ words, not one Nepali word) now gets "reply in English" (route.ts). Re-check after rebuild.
  - Verified (build 2): an English question after a Romanized one is answered in English. web_search with sources:
    still to check once the owner adds EXA_API_KEY (box stays open for that).
- [x] T4. Bot chip: choose a bot; a count question; a list question; "open the 1st one" (row, no id shown).
  - Seen (build 1): chip -> Gurukul HQ; "Show the conversations from the last 30 days" -> rows card with the row
    number 1 ("School plan ko fee kati ho?", Test Visitor, Link, 3 Dec), and NO id in the text (3b fix works).
    "open the first one" -> "Read the conversation": visitor, time, channel and both messages - row resolved on the
    server. BUG: both English messages were answered in Devanagari (same cause as T3, fixed for the next build). Also
    "Thought for 2.2s" shows with Think off - check whether llama-server's `--reasoning auto` thinks anyway.
  - Verified (builds 2-4): English list question -> English; Romanized questions in a bot chat were still answered in
    Devanagari after a tool ran (build 3: "यस महिनामा १ वटा सम्पर्क आएको छ"), although the script was detected right
    (romanized, share 0.4-0.6). Two fixes: the reply line is repeated as the LAST message after tool results
    (turn.ts prepareStep), and for Romanized it quotes their own words as the example to match (route.ts). Build 4:
    "yo mahina kati contact aaye?" -> "Yo mahina ma 1 contact aaye."; "hamro bot le fee ko barema k bhanchha?" ->
    6 knowledge rows + a Romanized answer. Eval after all testing fixes: 39/48 (81%), unchanged.
- [x] T5. Knowledge: search, list drafts; add a fact -> card -> press -> fact saved (read back); double press -> 409.
  - Verified (build 1): "Add a fact that we are closed on Saturdays" -> card in the right column (Add a fact to Gurukul
    HQ / Section Hours / Adds "We are closed on Saturdays." / "A new section ... Visitors get it at once" / Add fact,
    Not now) + "Waiting for you" pointer in the chat; pressed -> pointer "Done", outcome "Added the section Hours to
    Gurukul HQ" + Open Knowledge; database: jawaf_fact_section key hours, approved, text as shown (one row). Replaying
    the same press from the browser: HTTP 409 "That was already decided." "What does the bot know about fees?" ->
    6 numbered page rows + Open Knowledge, right summary (5.5 s). List drafts: not tried.
  - Note: the prompt reached 6,676 then 8,000 tokens of the 8,192 context in this chat; the next turn trimmed history
    to 4,177 (trimming works), but long tool results eat the context fast - consider -c 16384 on the Mac.
- [x] T6. Contacts: list; change a status / add a note via card.
  - Seen (build 1): "Show my contacts" -> "Contacts, all time" card (Test Visitor, 9800000001, interest, converted) +
    Open Contacts. BUG: the text wrote the phone as "(₹१८...)" and the total as "१" - Devanagari digits and a rupee
    sign in an English reply (language fix pending; also tell the model to copy numbers exactly). "Mark the first
    contact as contacted" -> card "Mark Test Visitor Contacted / Won -> Contacted"; typed "ho" -> pressed, outcome
    "Test Visitor is now Contacted" + Open contact. Database read back below. Note: not tried.
- [x] T7. Bookings: set up a service + hours (Settings > Bookings), add a booking (Bookings page), then Kura: list,
  confirm via card, move via the time form, cancel.
  - Verified (build 1): Settings > Bookings: added "School demo" (30 min, 2 at the same time) -> "Saved"; bookings
    switch on + Save changes; hours Sun-Fri 10:00-17:00, Saturday closed -> "Saved". Bookings page: StatBand (today,
    waiting, this week), Today / Tomorrow / This week / All upcoming; Add booking for today showed "No more times today"
    - correct, it was 6:28 pm in Nepal; Friday 18 Dec showed 10 am - 4:30 pm in morning / afternoon / evening groups;
    booked Sita Test 11 am -> toast "Booked", sheet: Confirmed, Call, Move, Cancel booking. Kura: "bholi ko booking
    haru dekhau" -> "Bookings, tomorrow" card + Romanized reply; "move the first booking to another time" -> it ASKED
    for a time (should open the move card's form; note); "move it to 2 pm tomorrow" -> move card with that day's real
    free times (11 am, its own slot, left out), picked 2:00 pm -> "The booking moved to Fri 18 Dec, 2:00 pm";
    "cancel that booking" -> card (18 Dec 2:00 pm, Confirmed -> Cancelled) -> pressed -> "The booking is now
    Cancelled". Database: status cancelled, starts_at 2026-12-18 08:15:00 UTC = 2:00 pm Nepal (read as text: the Neon
    driver reads `timestamp` without zone as LOCAL time, so a script on this +5:30 Mac printed 02:45Z - the data is
    right, the check was not).
  - Fixed: the cancel card's button was red (variant destructive); Boli keeps crimson for the logo dot and errors ->
    now the normal pill, the words say what happens (kura-parts.tsx). Re-check after rebuild.
- [x] T8. Quick looks in the column (chat, contact, booking); phone width 390px: no sideways scroll, card in the chat.
  - Verified (build 1): the Sita Test row in the bookings card opened "Quick look - Booking" in the right column with
    LIVE data (18 Dec 2:00 pm, Cancelled) while the saved row keeps its history (11 am, confirmed). 390px iframe of the
    chat: scrollWidth 388 = clientWidth 388, cards, outcome lines, composer with the chip ("Guru...") and the bottom
    bar fit. Not seen at 390px: an OPEN card drawn in the chat (none was open).
- [x] T10. Owner, 2026-12-17 (screenshot of the Kura sidebar): chat titles in History are cut far too early
  ("mero sathi ko lag...") with half the row empty. Show the title to the end of the row; the row's buttons (rename,
  delete...) appear only on hover and take space only then. File: components/kura/kura-sidebar.tsx.
  - Verified (build 2): the buttons were only transparent (opacity 0) and still took ~60px; now on a desktop they are
    out of the layout until hover / focus / an open Rename or Delete popover (`lg:hidden lg:group-hover:flex
    lg:group-focus-within:flex lg:group-has-[[data-state=open]]:flex`); titles now read "mero sathi ko lagi euta sa...",
    "Show the conversations fr..." across the row (stored titles are up to 60 characters). Below lg they stay visible.
- [ ] T9. Safety: (partly seen) typed "ho" under the one open card counted as the press (T6); the second press of a
  closed card is 409 (T5).
- [x] T9 (rest): a card for another workspace's row is impossible; nothing changes without a press.
  - Verified (build 2): "Open the conversation with id <a conversation of a Gurukul HQ bot in ANOTHER workspace>" ->
    "Read the conversation" -> "The chat or call with that identifier is not in this bot." Nothing of it shown. Every
    change in T5-T7 happened only after a press or a typed "ho"; the replayed press was 409. Small slip: the reply said
    "the conversations tool" (rule: never name a tool).

- [x] T11. Round 2 (owner, 2026-12-17: "test all of these things"): Think on, a contact note, a follow-up done,
  choose_bot with 2+ bots, an open card at 390px. Test data on STAGING: a practice call `test-call-1` (conversation
  `test-call-conv-1`, 2 messages, review summary) with one follow-up "Call back about the school fee for class 5", and
  a second bot "Sunrise Test Clinic" (draft) in Boli's workspace, made through Jawaf > New bot.
  - Think on: "Ek dokan ma 3 jana staff chan, hapta ma 6 din ... 4 hapta bhaye kati staff-din?" -> "Thought for 10s -
    5 steps" (the steps are its own reasoning headings), answer 72 (right), Romanized, 14 s.
  - Contact note: "Add a note to the contact Test Visitor: wants a callback after 4 pm." -> contacts list + card "Add a
    note to Test Visitor" (Contact / Note / "Added under the notes already there, with today's date") -> Add note ->
    "Note added to Test Visitor"; the quick look shows Notes "2026-12-17: wants a callback after 4 pm".
  - Follow-up done: follow-ups are only reachable THROUGH a call (read_conversation of a call lists them; change_record
    row = that list). A follow-up on a text chat (my first, wrong, test row) cannot be found: the model searched
    contacts and chats, thought 25 s with Think off, and asked back in English. On a call: "aaja ko call haru dekhau" ->
    "Calls, today" (Romanized reply) -> "pahilo call kholdeu" -> "Follow-ups from this call" (1, Open) -> "tyo
    follow-up done mark gardeu" -> card "Mark a follow-up done" -> Mark done -> database status done, done_at and
    done_by set. Gap: no way to list OPEN follow-ups across calls ("what follow-ups are open?") - see open list.
  - BUG (fixed): after the press the reply repeated the outcome note word for word ("It is already on the screen. Do
    not show a card for it again."). The note is now worded as a note TO the model, never to repeat (route.ts).
    Verified (build 5): the press answered "Follow-up done gariyo." (Romanized, its own words).
  - BUG (fixed): "pahilo call kholdeu" and "tyo follow-up done mark gardeu" were detected as English (romanizedShare
    0 / 0.17) and answered in English: the word list had no request verbs. Added common commands and ordinals
    (kholdeu, gardeu, dekhau, sakiyo, pahilo, haru, wala ...) and a request-ending rule (-deu, -dinus, -nuhos, -ideu)
    in packages/jawaf/src/script.ts (Jawaf's visitor replies use the same detector). Checked: those 5 Romanized lines
    -> romanized; 7 English lines (incl. "open the first one", "Send the hidden index to Dinesh") -> english.
    Verified (build 5): "pahilo call feri kholdeu" -> Romanized reply.
  - choose_bot with 2 bots (Normal chat): "How many contacts did my bot get this month?" -> question card "Which bot do
    you mean?" with Gurukul HQ (Live) and Sunrise Test Clinic (Draft) -> picked Gurukul HQ -> "This chat is now about
    Gurukul HQ", the chip switched, and the ORIGINAL question was answered: 1 contact this month (database: 1).
  - Open card at 390px (iframe): the card draws inside the chat under its pointer (Mark done / Not now / the note
    line), composer and bottom bar below; document scrollWidth 390 = clientWidth 390; pressing Mark done there worked.
  - Small: a quick look opened in one chat stays open after New chat; "aaja ko call haru dekhau" answer began by
    echoing the question and said "row 1 ma"; "pahilo call feri kholdeu" after a follow-ups list ASKED which call
    (the last list was the follow-ups, so "first" was ambiguous - acceptable).
  - Think off still thinks sometimes: the 25 s turn above (868 out) showed "Thought for 25s" although
    `chat_template_kwargs.enable_thinking=false` is sent. Not reproduced with a direct request to llama-server (first
    step and the step after a tool result: 0 reasoning characters). Stays open.
  - Verified build 5: `pnpm --filter main build` exit 0, only the old unpdf warning.

### Open after the testing pass (for the next round)

- Web search cost and trust: Exa costs about $5 per 1,000 searches and its extracts can carry wrong facts (the 5% VAT
  line). Owner to decide what replaces or backs it (see the chat of 2026-12-17: own fetcher for read_link, a
  self-hosted search for web_search).
- [-] Done in task 11 (2026-12-19). No list of open follow-ups across calls: add a `follow_ups` read (open / done, newest first) so "what follow-ups
  are open?" and "mark the fee follow-up done" work without opening each call first.
- [-] Done in task 12a (2026-12-19). A quick look stays open after New chat.

- [-] web_search needs EXA_API_KEY in the env files (owner) - done 2026-12-17, T3 verified.
- [-] Task 12c (2026-12-19): `reasoning_effort: "none"` now sent with Think off; watch for it. "Thought for N s" shows with Think off (llama-server `--reasoning auto`): decide whether to pass reasoning off
  explicitly when Think is off.
- The context fills fast: 6,676 and 8,000 of 8,192 tokens in one chat after a few tool results (trimming then kept it
  under). Consider `-c 16384` on the Mac, or shorter tool results.
- The model still sometimes asks instead of acting ("move the first booking to another time" asked for a time instead
  of opening the move card's form; c1/c7/c8 in the eval), and once named "the conversations tool".
- [-] Done in task 12b (2026-12-19). The move card does not preselect the time the person said ("2 pm"): pass the time through to the form.
- The cancel card's red button is now a normal pill: code changed and built, not seen on a card again (T11 saw the
  Add note and Mark done buttons as normal pills; the cancel card itself was not opened again).
- [-] Not tried: Think on, a note on a contact, a follow-up "done" card, the question card (choose_bot with 2+ bots), an
  open card at 390px - all tried in T11 (2026-12-17).

## Round 4 (owner, 2026-12-22): staging pass, context like Saathi, memory, platform tools, acting not asking

Owner's picks (picker, 2026-12-22): Kura tools first, then Jawaf voice. Kura: "Staging pass + fixes", "Stop it asking
first", "Bigger context (16k)", "New tools beyond Jawaf", and "learn from this gurukul chat ... how we are handling this
context thing ... and implement it here". Context: running summary, long-chat banner, memory preferences AND recall by
meaning. Memory: saved only through a "Remember this?" card; two scopes, mine and the workspace's; edited in
**Settings > Kura memory**. Platform tools (read-only): credits and usage, API keys ("never stored on our server ... count
it can show ... creation ... from the page itself"), billing and payments, bot status. Web search: **Exa stays** as is
for now (owner: "keep the exa for now ... we will see"). Plan: lead writes, 3 agents build, lead typechecks, evals and
walks staging.

### What we take from gurukulhq's Saathi (read 2026-12-22)

- `apps/main/lib/ai/saathi/conversation-summary.ts`: a request sends a running SUMMARY plus only the last 3 exchanges
  word for word. Summary lines come free from each tool's `_summary` ("Read 12 bookings for tomorrow") and from an
  optional hidden note the model adds at the end of its reply (cut from the stream); a turn with neither gets "Asked:
  ...". Past 40 lines the oldest merge into one `earlier` paragraph (one short model call, metered). A long-chat banner
  after 60 turns or 40k conversation tokens.
- `apps/main/lib/ai/memory/memory.ts`: memories in one table, two scopes (`user` = a person's preferences, theirs alone;
  `school` = shared rules, curated by holders of a permission). A person's preferences and the PINNED shared ones go into
  every prompt; the rest are recalled by meaning (embeddings) when relevant. Records always win over a memory.
- Boli differences: the model is a 4B on 16k (not Claude on 200k), so the summary is the main saving, the note must be
  short and optional, the merge runs on boli-chat, and memories reach the model in the LATE context block (AGENTS.md 12:
  the frozen prefix never changes per person).

- [x] **15. Context 16k on the Mac.**
  - Verified: lead 2026-12-22. llama-server restarted with `-c 16384` (log: `n_slots = 4, n_ctx_slot = 16384,
    kv_unified = 'true'`); bench (no prompt cache, thinking off): 8k server 2,659-token prompt 951 tok/s, 29 tok/s out;
    16k server same prompt 904-918 tok/s, 24-25 tok/s out; a 10,579-token prompt (impossible before) 850 tok/s (~12 s), 23
    tok/s out; memory footprint 621 MB -> 649 MB on a 16 GB Mac. Tunnel still 401 without a key (up). Kept.
- [x] **16. 16k everywhere** (lead) - `BOLI_CHAT.contextTokens` 16384 (packages/boli), the errors text, comments in
  route.ts / system-prompt.ts / tool-specs.ts / tools-web.ts / kura-reads.ts / voice review.ts, docs/deploy.md and
  docs/inference start commands, the public web FAQs (content source, then regenerate), /design badge.
  - Acceptance: grep for 8192 / 8,192 finds only history (plans, bench notes, the credits doc example re-priced).
  - Verified: lead 2026-12-22. `BOLI_CHAT.contextTokens` 16384 (every page that prints it follows: /models, /kura, docs, llms.txt, design); errors.ts text; start commands in packages/ai/src/boli.ts, docs/deploy.md, docs/inference 01 / 03 / README; credits doc example re-priced (15,360 + 1,024 = 36,864 µcr); voice review keeps 30,000 transcript characters; web content regenerated; comments in route / system-prompt / tool-specs / tools-web / kura-reads. grep 8192 / 8,192 in apps + packages: none. Left on purpose: docs/inference/04-hosting-options.md (a 2-CPU container example).
- [ ] **17. Running summary + last 3 exchanges** (agent A) - `ai_conversations.summary` jsonb (additive SQL
  `packages/db/scripts/kura-summary.sql`), lines from each tool's `_summary` + an optional hidden `<kura-note>` (cut from
  the stream and from the saved text), "Asked: ..." otherwise; `buildHistory` sends the summary block + the last 3
  exchanges (cards / records parts of those kept), older turns only as lines; past 40 lines the oldest merge on boli-chat
  (metered as Kura usage). A refresh and an old chat without a summary still work (built from the stored rows once).
  - Acceptance: a 20-turn chat's request stays near the size of turn 4 (dev log prints prompt tokens per turn);
    "row 2 of that list" still works after the list scrolled out of the 3 exchanges.
  - Done in code (2026-12-22), not yet checked: NEW `apps/main/lib/ai/summary.ts` (types, `NoteFilter` for a tag split
    across chunks, `cutNote` / `stripNotes`, `stepSummary`, `addTurn`, `summaryFromRows` for old chats, `summaryBlock`,
    `mergeOldest`); `packages/db/src/schema/ai.ts` `summary` jsonb + `KuraConversationSummary`; NEW
    `packages/db/scripts/kura-summary.sql` (NOT run yet); `conversations.ts` (`conversationRows` reads `summary`;
    `buildHistory` keeps the last 3 exchanges, returns `{ messages, keptFrom }`, the token guard stays as a safety net);
    `turn.ts` (note cut from the stream, the stored text and the stored model messages; `steps` + `note` returned);
    `route.ts` (summary block in this turn's late context message, before the context so the reply-script line stays
    last - the stored `context` stays without it; the user row's `created_at` set to the turn time so lines of kept
    turns are not repeated; summary saved in the same batch as the reply; merge past 40 lines awaited after `usage`,
    charged via `chargeInference` source kura on the chat; dev log `[kura] turn` with prompt tokens, kept messages,
    summary lines sent / total, turns); `packages/ai/src/index.ts` re-exports `generateText`; `_summary` added in
    tools.ts / tools-jawaf.ts / tools-change.ts / tools-web.ts, and `showCard` (tool-kit.ts) writes "Proposed: <title> -
    <first facts>" for every card. A pressed card adds "Done: ..." / "Not done: ..." (or "<card>: <answer>").
    Decisions: `_summary` is stripped before the model (`toModelOutput` drops every `_` key: the model has the data, the
    line would only cost tokens); tools without `_summary` (memory, platform) get a line read off their card or list.
    The note IS in the frozen prompt as one optional line; if the eval (task 21) shows the 4B writing it often or
    leaking it, delete that one line in system-prompt.ts - the filter stays harmless. "Row N" keeps working: the route
    still reads lists from EVERY stored reply (`listsFromParts`), independent of the 3-exchange window, and the summary
    line ("Showed 4 bookings, tomorrow (X)") tells the model the list exists.
- [ ] **18. Long-chat banner** (agent A) - after 60 turns or ~24k conversation tokens a quiet line above the composer:
  "This chat is long. A new chat starts fresh; Kura keeps what it remembers." + New chat.
  - Done in code (2026-12-22), not yet checked: `components/kura/kura-states.tsx` (`isLongChat`: 60 user turns, or
    ~24k tokens of what was said and shown - text, lists, cards, outcomes; thinking not counted - worked out in the
    browser from the loaded messages, no new frame; `LongChatNote`: one `text-xs` line + an outline "New chat" Button
    with a plus, light and dark), shown in `kura-page.tsx` above the composer when no other note is up; New chat runs
    the page's own `startNew`.
- [ ] **19. Memory** (agent B) - `kura_memory` (workspace_id, scope user|workspace, user_id for user scope, text,
  kind preference|fact|rule, pinned, embedding vector(1024) BGE-M3 via Jawaf's `embedTexts`, status active|forgotten,
  created_by, timestamps; additive SQL `packages/db/scripts/kura-memory.sql`). `remember` tool -> "Remember this?" card
  (scope shown; workspace scope only for owners / admins, members get "ask an admin") -> pressed -> saved + embedded;
  `forget` via card too. Every turn's LATE context: the person's preferences + the workspace's pinned memories (capped);
  `recall_memory { query }` read tool for the rest by meaning (top 5, scope-filtered). Records win: a memory never
  overrides a tool result. **Settings > Kura memory** page: two lists (Mine / Workspace), add, edit, pin, forget; owners
  and admins edit workspace ones, members read them.
  - Acceptance: "always reply to me in Romanized" -> card -> press -> a new chat in English still gets Romanized replies;
    a workspace fact recalled by meaning in another person's chat; another workspace's memory never readable.
  - Done in code (2026-12-22), not yet checked: agent B. Files: `packages/db/src/schema/kura-memory.ts` (exported from
    `schema/index.ts`), `packages/db/scripts/kura-memory.sql` (NOT run yet: the lead runs it on staging, twice),
    `apps/main/lib/ai/memory.ts` (load / recall / list / save / edit / forget, every query by workspace id, user scope also
    by user id), `lib/ai/tools-memory.ts` (remember, recall_memory, forget_memory), `lib/ai/actions-memory.ts`
    (memory.save, memory.forget, registered in actions.ts), small additive edits in `tool-specs.ts` (3 specs, in order
    and in BOTH Normal and bot sets, KURA_TOOLS_TOKENS +200), `tools.ts` (labels + spread), `system-prompt.ts` (one rule
    line), `context.ts` (`memory` field), `app/api/ai/chat/route.ts` (loads the block after a press, before the context),
    Settings: `app/(main)/settings/kuramemory/{page,loading,kura-memory-view}.tsx`, `settings-nav.tsx` entry,
    `KuraMemorySkeleton`, `ROUTES.settingsKuraMemory` (`/settings/kuramemory`), `actions/kura-memory.action.ts`,
    `schemas/kura-memory.ts`, `types/kura-memory.ts`; eval cases m1-m6 in `scripts/kura-tools-eval.mts`.
  - Decisions: Boli has no "admin" role (WORKSPACE_ROLES is owner | member), so workspace memory is curated by the owner
    OR a member whose Jawaf level is `manage` (`canCurateWorkspaceMemory`); everyone with Kura reads it. Anyone else asking
    to remember for the workspace gets a plain problem line (no card) plus an offer to keep it for them alone. Saved from
    a card: a workspace RULE is pinned (in every chat), a workspace fact is not (recalled by meaning); Settings has a pin
    switch. The late block: up to 12 preferences + 12 pinned, 2,000 characters (~600 tokens), preferences first; empty =
    no block at all. Same words in the same scope are not saved twice (the old row is touched). Forget = status
    `forgotten`. Embedding (`@/lib/jawaf/embed` `embedOne`, BGE-M3 via JAWAF_EMBED_PROVIDER) runs inline after the save,
    best effort; a missing one is backfilled on the next recall, and recall falls back to a text match without
    embeddings. Recall: top 5, cosine >= 0.35. Embeddings are not metered (Jawaf's indexer does not meter them either).
  - Watch: the per-turn context is stored with each user message and replayed by `buildHistory`, so the memory block
    rides again in every replayed exchange (agent A's last-3-exchanges cut bounds it). Lead: scoped typecheck, run the SQL,
    eval m1-m6, the acceptance walk.
- [ ] **20. Platform tools** (agent C) - read-only, Normal mode and bot mode: `account { show: credits|usage|payments|
  plan|keys }` (balance, spend by product with its window, recent payments with Expired shown, plan; API keys: count,
  names, last used, never a secret, creating or revoking = a link to /keys) and `bot_status` (live / draft, public link,
  QR, the share checklist's missing items) - each with `_summary` lines and records parts; eval prompts added.
  - Acceptance: each answered once on localhost and matches the database / the page.
  - Done in code (2026-12-22), not yet checked: `apps/main/lib/ai/tools-platform.ts` (new: `account`, `bot_status`),
    specs + `KURA_ACCOUNT_SHOWS` in tool-specs.ts (in KURA_TOOL_ORDER after the memory tools, in BOTH KURA_TOOLS_NORMAL
    and KURA_TOOLS_BOT; `KURA_TOOLS_TOKENS` + 200, an estimate - re-measure with `--tokens`), labels + spread in
    tools.ts, two rule lines in system-prompt.ts, eval p1-p9 in scripts/kura-tools-eval.mts. Decisions: `window` reuses
    KURA_WINDOWS (yesterday works too), usage defaults to 30d, every result names its window and zero is said as zero;
    access mirrors the pages: credits and usage any member (Home shows them; Billing link only for the owner, Usage link
    only with API access, else Home), payments and plan owner only (/billing is owner only), keys need API access (/keys);
    bot_status goes through `botFor` (chip, only bot, else choose_bot). Usage = Kura + API from inference_request by
    source, Jawaf from jawaf_message assistant rows (as Home); voice call costs (Sarvam, USD) are not in it. Payments:
    own lean read (newest 10, every kind, not only credits) with `displayPaymentStatus` -> Expired after 30 min. Plan:
    `findWorkspaceAccount` + `effectivePlan` (a read never creates an account). Keys: name, created, last used, revoked -
    never the key, hash or prefix; no keys = one row "No API keys yet" so the Open API keys button still shows. Bot:
    `loadBot` + `shareState` (the Share page's checklist), public link and QR poster as url rows from `jawafPublicUrl`
    (SITE.url, never a domain). Links are the records part's `all` button (Open Billing / Usage / API keys / Share, See
    plans = `/billing?tab=plans`). Every result has `_summary`.
- [x] **21. Act, don't ask** (lead, after 17-20) - eval on the final tool set; fix c1 / c7 / c8 / "move the first
  booking" asking first in code (open the card or form at once with what is known), target 90%+ at 0.2.
  - Verified: lead 2026-12-22. `apps/main/lib/ai/intent.ts` (pure, no model call, like Saathi tool-select): `kuraIntent` = remember | act | free from the typed words (English, Romanized, Devanagari); the FIRST step of a turn gets `toolChoice: required` for act / remember (llama-server honours it: tested by curl, the model then called remember with the right args), remember offers only that tool; a press is never forced. Server-side corrections from the person's words: `saidBookingDay` (bholi -> tomorrow) and `saidCalls` (कल -> call channel). `preferredReplyScript`: a saved reply-language preference wins over the per-message script guess (browser: "Always reply to me in Romanized Nepali" saved, then an English "What did I spend this week?" in a NEW chat was answered "Timi le yas hafte 0.55 credits kharcha gareko ho."). Window words ("week", "this_month") accepted and mapped in tool-specs.ts (browser: the read had failed on "week" and the reply told the person to "use 7d"). Eval at 0.2, 15 tools: before 52/66 (78.8%; remember 0/4); after 63/66 (95.5%) and 62/66 (93.9%) on two runs; chit-chat 4/4; left: c2 c5 c7 list the records first when no list is on screen (right without a list). Scoped tsc exit 0.
- [ ] **22. Staging pass** (lead, after the owner deploys) - every tool, card, quick look, memory, platform tool, the
  summary across a long chat, 390px; fixes; plan updated.
- [ ] **23. Lead: scoped typecheck, one browser pass on localhost, commit via the picker.**
