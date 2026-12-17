# Kura tools: the business owner's assistant reads and changes Jawaf after a yes

| | |
|---|---|
| **App / module** | `main/kura` (+ `packages/ai`, `packages/webdata`) |
| **Status** | Planned |
| **Opened** | 2026-12-17 |
| **Last updated** | 2026-12-17 |
| **Files** | `apps/main/app/api/ai/chat/route.ts`, `apps/main/lib/ai/{protocol,parts,tools,actions,context,system-prompt}.ts`, `apps/main/components/kura/*` (composer bot chip, cards, side column), `packages/ai/src/agent.ts`, `apps/main/scripts/kura-tools-eval.mts` |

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

- [ ] **1. Protocol and agent loop with tools** - tool frames in `lib/ai/protocol.ts` (record lists, a card with the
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
  - Verified:
- [ ] **2. The bot chip** - `aiConversations.botId` (additive SQL), a chip in the composer (Normal / each bot the
  member can use), sent with each turn; a `choose_bot` question card when the bot is unclear, which switches the chip.
  - Acceptance: chip persists per chat; the question card appears with two bots and switches on a press.
  - Done in code (2026-12-17), not yet checked: `aiConversations.botId` (`packages/db/src/schema/ai.ts`, FK to
    jawaf_bot, ON DELETE SET NULL) + `packages/db/scripts/kura-bot-chip.sql` (NOT run); `lib/ai/bots.ts` (bots per
    workspace, Jawaf-gated); `components/kura/{bot-chip.tsx,kura-bot.store.ts}`, the chip in `chat-composer.tsx` (Popover
    + Command, search from 6 bots), sent as `botId` every turn and stored on the chat; `kura-route.tsx` reads the bots;
    `choose_bot` shows a question card with 2+ bots and uses a single bot silently (both move the chip via a `bot` frame).
  - Verified:
- [ ] **3. Read tools** - knowledge (search a bot's knowledge with `retrieve`, list facts / Q&A / suggestions),
  conversations and calls (count by window, list, read one), contacts, bookings (after jawaf-voice task 10), insights;
  every one filtered by workspace and checked with `canUseProduct(ws, 'jawaf')`.
  - Acceptance: each tool answered once in Chrome on the demo workspace; a forged id from another workspace returns
    nothing.
  - Verified:
- [ ] **4. Web tools** - `read_link` (Firecrawl through `@repo/webdata`) and `web_search` (Exa), sources shown under the
  reply, costs recorded in admin Costs; content marked as data in the prompt.
  - Acceptance: a pasted link is summarised with its source; a search shows 3+ sources.
  - Verified:
- [ ] **5. Change tools behind cards** - add / edit a fact or Q&A, approve / dismiss a suggestion, add a note, confirm /
  move / cancel a booking, update a contact, close a follow-up; each card built on the server, executed once through
  the existing Jawaf functions, the outcome told to the model.
  - Acceptance: each change made once in Chrome and read back from the database; two presses -> 200 then 409.
  - Verified:
- [ ] **6. Column: cards, forms, quick looks** - confirmations and forms open in the side column with the one-line
  pointer in the chat; quick looks for a conversation, call, booking, contact.
  - Acceptance: desktop and 390px; nothing scrolls sideways; typing instead of pressing still works.
  - Verified:
- [ ] **7. Test set and eval** - `apps/main/scripts/kura-tools-eval.mts`: 40 prompts (Nepali, Romanized, English)
  with the expected tool and arguments, run against boli-chat, printing accuracy and the misses.
  - Acceptance: a run printed with its numbers in this file; misses fixed or listed.
  - Verified:
- [ ] **8. Lead: typecheck, browser pass, commit via the picker**
  - Acceptance: scoped tsc exit 0; one Chrome pass; no em / en dashes; commit offered.
  - Verified:

## Waves (both plans)

- **Wave 1** (parallel, separate folders): A - jawaf-voice 1, 2 (code only; the SQL is run after the owner's yes);
  B - kura-tools 1, 2. Lead: jawaf-voice 3 in Chrome (the agent), typecheck once.
- **Wave 2**: A - jawaf-voice 4, 5; B - jawaf-voice 6, 7, 8; C - kura-tools 3, 4, 7 (eval written). Lead: real
  practice call, typecheck once.
- **Wave 3**: A - jawaf-voice 9, 10; B - jawaf-voice 11; C - kura-tools 5, 6 (+ booking reads). Lead: eval run.
- **Wave 4**: lead only - both plans' last task, one browser pass, commit via the picker.
