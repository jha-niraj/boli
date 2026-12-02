# First staging deploy (all four apps on Cloudflare, model through a Mac tunnel)

| | |
|---|---|
| **App / module** | `repo/launch` (apps/main, apps/admin, apps/web, apps/jobs, scripts/deploy.mts) |
| **Status** | In progress |
| **Opened** | 2026-11-29 |
| **Last updated** | 2026-11-29 |
| **Files** | apps/*/wrangler.jsonc, apps/*/.env (staging), apps/*/.env.production (DATABASE_URL only), scripts/deploy.mts, deploy/r2-cors.staging.json, docs/deploy.md |

## What was asked

Niraj, 2026-11-29: get Boli onto Cloudflare to test it, following gurukul's practices from day one (same deploy script,
three env files, staging at the top of wrangler). Decisions, via the picker:

| # | Decision |
|---|---|
| D1 | Today is a **staging** deploy. Staging uses the current database (`ep-cold-violet`, shared with `.env.local`). The new Neon database (`ep-frosty-band`) is **production**: it sits in every app's `.env.production` and nothing touches it until a production deploy. |
| D2 | All four apps deploy to staging: jobs, admin, main, web. |
| D3 | Addresses: web = `boli.gurukulhq.com`, main = `boli-app.gurukulhq.com` (Niraj attaches both by hand in Cloudflare; no `routes` in code), admin = its workers.dev address, jobs = none (service binding only). |
| D4 | Cloudflare account = gurukul's (`417cf3...`, workers.dev subdomain `shunyatechofficial`). |
| D5 | Payments on staging: test mode (the test keys already in `.env`). |
| D6 | boli-chat and bge-m3 answer from the Mac through a named Cloudflare Tunnel (`boli-llm.gurukulhq.com` -> :8080, `boli-embed.gurukulhq.com` -> :8081) until the monthly GPU exists. |
| D7 | `JOBS_RUNNER=workflow` on staging (main, admin). |
| D8 | Names: Workers `boli-{main,admin,web,jobs}` (`-staging` at the top level); buckets `boli-files-staging`, `boli-next-cache-staging` / `boli-files`, `boli-next-cache`. The template's `basecode-*` names go. |

## What "done" looks like

- `pnpm deploy:staging all --dry-run` prints `jobs, admin, main, web`; a real run stops only on the R2 keys Niraj has not pasted yet.
- Every staging `.env` has real https URLs, no placeholder except the two R2 keys; `pnpm env:check` OK.
- Niraj has one checklist (docs/deploy.md) that takes him from nothing to the four Workers answering, in order.
- The staging database holds every table and column the code expects (read-only check).

---

## Tasks

- [x] **1. Wrangler: account id, boli names, staging + prod buckets** (all four files).
  - Acceptance: wrangler's own config reader prints the right names, buckets and service bindings for both environments.
  - Verified: `unstable_readConfig` on all four, both envs: account 417cf3..., staging = boli-*-staging with JOBS>boli-jobs-staging, boli-files-staging / boli-next-cache-staging, 0 crons; prod = boli-* with JOBS>boli-jobs, boli-files / boli-next-cache, main 2 and jobs 2 crons; jobs 8 workflows each. No `basecode` left in code.
- [x] **2. Staging `.env` values** (URLs, tunnel hosts, embed provider, JOBS_RUNNER, R2 account + bucket, R2 key placeholders).
  - Acceptance: env-status script shows no localhost and only the two R2 keys as placeholders; `pnpm env:check` OK.
  - Verified: env-status (names only): staging .env of the four apps has no localhost; placeholders only R2_ACCESS_KEY_ID / R2_SECRET_ACCESS_KEY in main and jobs. `pnpm env:check` "OK: every app has three files with the same keys"; .env = ep-cold-violet, .env.production = ep-frosty-band in all four. Mac key file == staging LLAMA_API_KEY (compared, not printed).
- [x] **3. deploy.mts: `all` / `next` / several apps / `--skip` / `--dry-run`** (ported from gurukul).
  - Acceptance: dry runs print the expected lists; unknown app prints usage.
  - Verified: `--dry-run`: staging all -> jobs, admin, main, web; next -> admin, main, web; `web main` -> main, web; `all --skip jobs,web` -> admin, main; `nope` -> "Not an app: nope"; `all --skip` -> usage.
- [x] **4. R2 CORS file for browser uploads** (presigned PUT from main: profile photo, Jawaf files).
  - Acceptance: JSON matches Cloudflare's documented format; origins = boli-app.gurukulhq.com + localhost:3100.
  - Verified: deploy/r2-cors.staging.json follows the `rules[].allowed.{origins,methods,headers}` shape from the R2 CORS docs (context7); GET/PUT/HEAD, ETag exposed. Applied by Niraj (docs/deploy.md step 2).
- [x] **5. Staging database matches the schema** (read-only: every schema table/column exists).
  - Acceptance: script prints 0 missing.
  - Verified: temporary tsx script (deleted after) over information_schema: "Target database: ep-cold-violet-bigh1how-pooler / schema tables: 49, missing: 0". Nothing to migrate.
- [x] **6. Niraj's checklist** (docs/deploy.md): Cloudflare login, R2 buckets + CORS + API token, tunnel, Google OAuth, Resend, deploy, domains, smoke test.
  - Acceptance: every command copy-pasteable; every step says where to click.
  - Verified: docs/deploy.md written (8 steps + production notes). Commands not run here (owner only).
- [x] **6b. Jawaf embeddings on Workers AI** (owner pick 2026-11-30): `workersAiBatch` in packages/jawaf/src/embed.ts implemented (REST `ai/run/@cf/baai/bge-m3`, `{ text }` -> `result.data`, normalised, 1024 dims checked); `CLOUDFLARE_ACCOUNT_ID` + `CLOUDFLARE_AI_TOKEN` in main and jobs (all three files), staging `JAWAF_EMBED_PROVIDER=workers_ai`, `LLAMA_EMBED_BASE_URL` blank; the embed tunnel host dropped from docs/deploy.md (new step 3b: the token).
  - Verified: scoped tsc packages/jawaf embed exit 0; `pnpm env:check` same keys, only CLOUDFLARE_AI_TOKEN left to fill in .env. Not called against Cloudflare yet (needs the owner's token).
- [ ] **7. Niraj runs it** (deploy, domains). _Owner only._
  - Verified:

---

## Verification pass

- [ ] Typecheck: scripts/deploy.mts only (tsx parses it in the dry runs)
- [ ] Anything the owner must run: listed in docs/deploy.md, not run here

## Notes / decisions

- Monthly GPU for the model is the next job, after staging works (D6 is the bridge).
