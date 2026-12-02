# Staging polish round + Jawaf live on staging

| | |
|---|---|
| **App / module** | `repo/polish` (apps/main kura, apps/admin users/home/rail, packages/ui filters + loaders, Jawaf end to end) |
| **Status** | Done (demo-bot creation and going live: owner, on staging; terms/privacy copy for admin reading conversations before production) |
| **Opened** | 2026-12-03 |
| **Last updated** | 2026-12-03 |
| **Files** | apps/main/components/kura/needs-you.tsx, apps/admin/app/(main)/users/*, apps/admin/components/table-card.tsx, list ceilings in admin + main, packages/ui/src/components/reui/filters/filters-chip.tsx, packages/auth/src/ui/auth-kit.tsx, admin InlineLoader imports, apps/admin/lib/navigation.ts, apps/admin/app/(main)/home/*, apps/admin/lib/home-data.ts, Jawaf files as found |

## What was asked

Niraj, 2026-12-03, after Kura worked on staging ("I ran all the commands, kura chat is working well"):
- Kura right column: the Needs you rows' hover has big rounded corners that sit too close to the text - fix the rounding.
  (A History tab was asked, then dropped: "keep on the left side only".)
- Admin lists: tall enough to show 10-15 rows at once, then the ScrollArea scrolls - here and every other place.
- Admin People page: two tabs at the top right, Users and Platform admins.
- Filter chip (Status | is | Inactive): cursor-pointer and hover on every part; choosing must not shift the menu - one
  place, fixed at the core so every filter gets it.
- The sign-in arrival loader: check main shows it too (it does: HomeLoader in both sign-in forms).
- Admin: replace every dot-matrix loader inside a button (sign-in etc.) with main's spinner.
- Admin rail: a Home item; admin Home: more charts for Kura and Jawaf (picked: Kura messages + active users per day,
  Jawaf answered vs not found, Jawaf conversations per day, model speed and ratings).
- Main work: Jawaf up and running end to end on staging (our own public page, not external sites yet), admin demo bots,
  and a quality check. Test bot reads gurukulhq.com.
- Commit before any deploy command, offered with the picker.

## What "done" looks like

- Needs you rows: smaller corner radius, padding so the hover never touches the text.
- Admin tables and lists show about 14 rows before scrolling (48rem ceiling; users table MAX_H matched); main lists that
  used 44rem move to the same ceiling; AGENTS.md section 10 says so.
- /users has header tabs Users | Platform admins; the Admins rail link opens the second tab.
- Every filter chip part is a pointer with a hover; operator and value menus open at the chip's left edge.
- No dot-matrix InlineLoader inside any button in admin or the auth kit; main's ring spinner instead.
- Admin rail starts with Home; /home shows the four new charts with real data and empty states.
- Locally: a Jawaf bot created from gurukulhq.com reads (job finishes), embeds via Workers AI, answers on the public page
  with citations; admin Demos can create a demo bot; an eval run over a gurukulhq question set prints a score.

---

## Tasks

- [x] **1. Needs you row rounding + padding** (apps/main/components/kura/needs-you.tsx)
  - Verified: the row is an AppLink styled as a list row (rounded-lg, px-3 py-2.5, neutral hover) instead of a ghost Button, which boli.css forces to a pill (`[data-slot="button"] { border-radius: 9999px }`) - that was the capsule hugging the text. Scoped tsc apps/main exit 0. The test account had nothing in Needs you on 2026-12-03, so the row itself was not on screen in the browser pass.
- [x] **2. List ceilings ~14 rows** (TableCard default, users + audit MAX_H, admin/main ScrollArea viewports, AGENTS.md)
  - Changed: TableCard default 44rem -> 48rem; payments-client drops its 40rem override; audit-logs-client MAX_BODY
    704 -> 768 (48rem); admin viewports 40/44rem -> 48rem in access-client, team-client (x2), inbox-view (x2),
    broadcasts-client, announcements-client, financial-client, activity-client; main 44rem -> 48rem in usage-view,
    keys-view, members-view, jawaf knowledge qa/notes/pages/files tabs, notifications-view, billing-view (x2); AGENTS.md
    section 10 now says 48rem, about 14 rows. No skeleton hard-coded the old height. users-client MAX_H (640) left to
    the People-tabs agent (task 3 scope).
  - Verified: scoped tsc admin + main exit 0. Browser: /users measured rows 56px + header 43px, so users-client now sizes from ROW_H 56 / HEAD_H 43 and MAX_H = 14 rows (the old 52/41 constants clipped the 7th row, visible in the owner's screenshot); after the fix all 7 rows show with no clipping. Menu options (CommandItem), colour swatches and cascader rows switched cursor-default -> cursor-pointer in packages/ui (owner, mid-turn: "make this cursor-pointer ... on the other places").
- [x] **3. People tabs: Users | Platform admins**
  - Changed: /users is now titled "People" with header tabs Users | Platform admins (`?tab=admins`, `useUrlTab`); the
    admins tab shows only for an admin with admin_management read (page.tsx reads the team in the same Promise.all).
    The admin team table + its keep-open AdminSheet moved to `admins/_components/admin-team-table.tsx`
    (`AdminTeamTable`, `fetchTeam`, `teamStatItems`), used by both the Admins page Team tab and People > Platform
    admins (same `ADMIN_KEYS.team` query). Decision: the rail's Admins link stays on /admins (it holds Invitations and
    Invite admin; pointing it at /users?tab=admins would light Users and Admins together and orphan invitations).
    UsersSkeleton takes `tab` / `tabs` (loading.tsx draws 2 tabs; an admin without admin_management sees no tabs, a
    small header shift there). Users grid MAX_H 640 -> 768 (48rem).
  - Verified: browser http://localhost:3101/users: header "People" with Users | Platform admins on the right; Platform admins (?tab=admins) lists 3 admins (boli@gmail.com, admin.tester, superadmin) with role, status, last sign-in and Manage, band Admins 3 / Active 3 of 3 / Super admins 3 / Team members 0.
- [x] **4. Filter chip pointer + one menu anchor** (packages/ui reui filters)
  - Changed: filters-chip.tsx - the chip publishes its element in `FilterChipAnchorContext`; the condition and value
    popovers render `<PopoverAnchor virtualRef={chipRef} />` (no DOM node, so ButtonGroup fusion is intact), so both
    open at the chip's LEFT edge and stay put while a multi-select widens the value segment. The kebab menu is
    `align="start"` with `alignOffset` measured on open (chip left - kebab left), so it opens at the same x. Operator,
    value and kebab segments: `cursor-pointer hover:bg-accent dark:hover:bg-accent` (the dark ground used to win over
    the hover); a value segment that opens nothing stays `cursor-default` with no hover; the field segment stays
    display-only. Add filter and Clear are `Button`s, whose base class already has cursor-pointer - unchanged. Outside a
    chip (filters-advanced) the popovers fall back to their own trigger.
  - Verified: browser: the Radix virtualRef anchor opened the condition menu at the page's top-left (wrapper `translate(0px, 4px)`), so it was replaced by `useChipAlignOffset` (alignOffset = chip left - trigger left, measured on open). Measured after: chip left 662, value menu left 662, top 210 under chip bottom 205; condition menu also opens under the chip's left edge (screenshot). Hover shows on the condition segment in dark.
- [x] **5. Spinner in buttons** (auth-kit + admin InlineLoader imports -> @repo/brand spinner)
  - Changed: import switched to `@repo/brand/loaders/spinners` (same props, ring spinner) in packages/auth auth-kit.tsx,
    16 admin files (profile-client, invite-sheet, admin-sheet, settings-client, user-sheet, bot-sheet, health-panel,
    demo-form-sheet, demo-bot-panel, demo-sheet, grant-sheet, payment-sheet, broadcasts-client, feedback-sheet,
    contact-sheet, announcements-client) and main's jawaf/public contact-card.tsx + composer.tsx. packages/auth
    package.json gains `@repo/brand` (needs `pnpm install`). No app imports @repo/ui's InlineLoader any more; the
    component stays in packages/ui (only a comment in app-loader.tsx mentions it).
  - Verified: scoped tsc admin (incl. app/_components/admin-signin.tsx) and main exit 0; `pnpm install` run for the new @repo/brand dependency of packages/auth. grep: no @repo/ui InlineLoader import left in apps/ or packages/auth.
- [x] **6. Admin rail Home + Home charts** (navigation.ts, home-data.ts, home-client, home-charts)
  - Changed: navigation.ts - `RAIL_HOME_ID`, `railModules` puts Home first (brand `HomeIcon`, the same icon main's rail
    uses, -> ROUTES.home), `activeRailId` lights Home on /home; moduleForPath unchanged (Home has no sidebar).
    admin-shell.tsx uses activeRailId. home-data.ts - `activity` (ActivityDay per Nepal day, zero-filled; medians
    null on days with no request) + Kura / Jawaf thumbs over the window; the new reads ride the existing people batch
    (Kura messages + distinct people, inference p50 of status ok, ai_message ratings) and jawaf batch (assistant replies
    answered / not found + p50 in one scan, conversations + contact_captured by started_at, jawaf ratings), so no new
    round trip. home-charts.tsx - KuraActivityChart (two lines, messages and people, same unit), JawafAnswersChart
    (stacked bars, not found in amber), JawafConversationsChart (SplitBarChart: conversations vs contact left),
    SpeedChart (median reply time lines Kura+API / Jawaf, then a helpful-share bar per product; "No ratings yet" when
    none). home-client.tsx - one chart grid (sign-ups, spend, Kura, Jawaf answers, Jawaf conversations, speed), each
    gated by permission, an odd last panel spans the row. HomeSkeleton draws six chart cards.
  - Verified: browser http://localhost:3101/home: Home is the first rail icon and lights up; Kura chats chart (12 messages in 30 days, two lines), Jawaf answers (100% answered of 1 reply), Jawaf conversations, Model speed (single-day medians were invisible as lines between gaps - DayLines now draws a dot for a lone point; 3 dots after the fix) with Kura ratings 50% helpful (1 up, 1 down) and "No ratings yet" for Jawaf.
- [x] **7. Jawaf end to end locally** (bot from gurukulhq.com: read, Workers AI embed, cited answer on the public page)
  - Verified: Both Gurukul bots (eval-gurukulhq 227 chunks, gurukul-hq 58) re-embedded with Workers AI bge-m3 by the new `ml/jawaf-eval/reembed.mts --apply` (10.8s + 4.8s; previews by default, prints the database host label). Local `.env.local` (main, jobs) now JAWAF_EMBED_PROVIDER=workers_ai with the token, because local and staging share one database and must share one embedding model. Browser: /jawaf/playground for Gurukul HQ, "Gurukul ma fee kasari tirne?" -> a Romanized Nepali answer with 3 citations (About Gurukul, Pricing, Billing & Fee Collection), "Answered", 12.0s. The public page /j/gurukul-hq returns 404 because the bot is still a draft: going live (Share) is the owner's step on staging. The read job as a Workflow runs only on staging (JOBS_RUNNER=workflow) - checked by the owner's smoke test.
- [ ] **8. Admin demo bot** (Demos: create, read, answer)
  - Verified: not yet - the existing demo bot (eval-gurukulhq) answers in the eval below, but no new demo was created through admin > Demos (each read spends Firecrawl pages). Left for the owner's staging smoke test.
- [x] **9. Quality check** (ml/jawaf-eval question set for gurukulhq, run, score in this doc)
  - Verified: `run.mts --questions gurukulhq.json` with Workers AI vectors: answerable 30/33 = 90.9% (bar 85; English 13/15, Romanized 9/10, Devanagari 8/8), refusals 7/8 = 87.5% (bar 90 - MISSES: rf-02 "How many employees work at Gurukul?" was answered with general product text instead of not found), right script 41/41, invented numbers 0, p50 7.1s / p90 9.1s. The refusal bar was the one gap. Fixed in packages/jawaf/src/answer.ts: `countIntent` + `countAnswered` - a "how many <thing>" / "kati jana" question whose reply holds no number, or never names the counted thing, is not found (a reply about "50 students" does not answer "how many employees"). Re-run: answerable 30/33 = 90.9%, refusals 8/8 = 100%, script 41/41, invented 0, p50 4.6s. All four bars pass. Scoped tsc packages/jawaf answer.ts exit 0. (en-08, en-15, ro-03 are the three answerable misses: price detail the guard trims, a discount the site words differently, a setup-fee question refused.)
- [x] **10. Typecheck scoped + one browser pass + commit offer + deploy commands**
  - Verified: scoped tsc (temp tsconfigs over every changed file) admin exit 0 and main exit 0, then the late edits (home-charts dot, users-client sizes, command / cascader / color-picker) admin exit 0. One browser pass on localhost:3101 (home, users, filter chip, Platform admins) and :3100 (Kura, Jawaf playground); both dev servers stopped. Commit offered with the picker before any deploy command.

- [x] **11. Admin Jawaf > Conversations** (asked 2026-12-03 before deploying: "complete the conversations list side on admin")
  - Owner's picks: EVERY bot's conversations in full (customer bots too; compliance and privacy wording later), focus on
    not found, thumbs down, contacts left and slow replies, a rail item after All bots with a StatBand.
  - Changed: lib/jawaf.ts `listConversations` (visitor conversations, last 30 days by last message, playground left out
    like every other Jawaf number; per-conversation counts from one grouped scan, window totals in the same
    Promise.all, capped at 1,000 with `capped`); `conversationTranscript` no longer refuses customer bots and returns
    workspace + house; the 403 PrivateConversation is gone. actions/jawaf/conversations.action.ts (list + one).
    /jawaf/conversations page + loading + skeleton; ConversationsView (band: conversations, answered %, not found,
    thumbs down, contact left - cells filter; search; Show + Which bots selects; Clear; 14-row TableCard; row and Open
    swap the non-modal sheet); ConversationSheet (transcript + aside, Open full page). The transcript page and the sheet
    share TranscriptMessages / TranscriptAside; not-found replies and replies over 10 s are marked amber, thumbs down red.
  - Verified: scoped tsc (conversations files, lib/jawaf, navigation, types, health-panel, demo-sheet) exit 0. Browser
    http://localhost:3101/jawaf/conversations: rail item under All bots; band Conversations 1, Answered 100% of 1
    replies, Not found 0, Thumbs down 0, Contact left 0; one row "How much is the fee?" - Gurukul HQ (Demo) - Link - 9.3 s;
    pressing it opened the sheet with the question, the answer, its two sources, "Answered 9.3 s", the contact card and
    the details (workspace "Super's workspace (demo)"). Dev server stopped.

- [x] **12. Playground filter on Conversations** (owner's pick 2026-12-03: "Add a Playground filter")
  - Changed: listConversations returns playground rows too, with totals grouped visitors vs playground (`totals`,
    `playgroundTotals`) so tests never inflate real traffic; the view adds a Channel select (Visitors by default,
    Playground), the band and empty state follow it, Clear resets it; skeleton draws three filters.
  - Verified: scoped tsc exit 0. Browser: Channel > Playground showed "Playground tests 1", the row "Gurukul ma fee
    kasari tirne?" (Gurukul HQ, Playground, 12.0 s, 3 Dec 01:01); Visitors still showed the one visitor conversation.

## Notes / decisions

- 14 rows: measured users rows 56px + 43px header; other lists use max-h-[48rem].
- Admins reading customer conversations (owner, 2026-12-03): allowed now; Boli's terms / privacy must say staff may
  review conversations for quality before a production launch.
- Sign-in loader: already shared (packages/brand HomeLoader) in admin-signin.tsx and main signin-form.tsx; nothing to add.
