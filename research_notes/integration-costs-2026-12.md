# Integration costs - what Boli pays for (research, 2026-12-03)

Input for an admin "Costs" view. Code facts are from the repo at commit 0cdab3d. Prices were read on the official
pages on 2026-12-03 (URLs in the notes); "unconfirmed" means no official number was found.

## Table

| Service | Used for | Where in code | Billed by | Price (seen 2026-12-03) | Free tier | Usage recorded today? | Usage API |
|---|---|---|---|---|---|---|---|
| **Firecrawl** | Jawaf: map a site, scrape each page (first read + weekly re-read) | `packages/webdata/src/firecrawl.ts:56` scrape, `:99` map, `:171` scrapeSite (unused), `:216` creditUsage (unused); called from `packages/jawaf/src/crawl.ts:183` (map) and `packages/jawaf/src/jobs/steps.ts:176` (scrape, `pdfMaxPages: 5`, no `maxAge`) | Credits: scrape 1/page (PDF 1 per PDF page), map 1/call, JSON +4, ZDR +1 | Hobby $19/mo 5k credits; Standard $99 100k; Growth $399 500k; Scale $749 1M. Extra credits in $5 blocks (Hobby 1k, Standard 2k per $5) | 1,000 credits (one-time / free plan), concurrency 2 | Partly. `jawaf_page` (one row per page, `billed` free/paid, `last_read_at`), `jawaf_source.pages_found`. Map calls and re-reads are NOT counted anywhere; `jawaf_job` rows (kind, slices) show jobs ran | YES: `GET /v2/team/credit-usage` (remaining, plan credits, period) - already wrapped as `firecrawlCreditUsage()`, never called; `GET /v2/team/credit-usage/historical?byApiKey=true` (credits per billing period) |
| **Exa** | Web search for AI tools | `packages/webdata/src/exa.ts:43` | Per search | not researched (dormant) | - | No | - |
| | | **No caller anywhere and no `EXA_API_KEY` in any env file - dormant, cost 0** | | | | | |
| **Resend** | All mail: sign-in codes, welcome, password changed, billing reminders, member invites, admin invites, Jawaf claim / paused mails, broadcast test | `packages/email/src/send.ts:134` (single `POST /emails`); callers `packages/auth/src/server.ts:58,146,161,209`, `packages/billing/src/reminders.ts:86`, `apps/main/lib/workspace-members.ts:93`, `apps/main/actions/profile.action.ts:129,149`, `apps/admin/actions/admin.action.ts:220`, `apps/admin/actions/broadcasts.action.ts:160`, `apps/admin/actions/jawaf/claims.action.ts:91`, `apps/admin/actions/jawaf/bots.action.ts:101` | Emails per month (plan tiers) | Pro $20/mo 50k, $35/mo 100k, overage $0.90 per 1k; Scale from $90/mo 100k | 3,000/mo, max 100/day, 3 domains | No. `sendEmail` returns `{status, id}` and logs only on failure. `broadcast.sent_count` exists but broadcast sending is not wired (only the test send) | Usage only, no money: `GET /usage` (daily + monthly sent vs limit, `resets_at`); `GET /emails` (list). No cost/invoice API |
| **Sarvam AI** | (a) Jawaf file OCR for scanned PDFs / images (Document Intelligence). (b) Jawaf public chat voice input (speech to text, 30 s max clip) | (a) `packages/sarvamai/src/documents.ts:138` submit, `:149` status; called from `packages/jawaf/src/jobs/steps.ts:297` (+ poll ~:303). (b) `packages/sarvamai/src/speech.ts:72`; called from `apps/main/app/(public-chat)/j/[slug]/api/[...path]/route.ts:155`. TTS, translate, text-lid exist in the package but have NO callers | OCR per page; STT per hour of audio | Doc AI Parse Rs 0.50/page (INR), Extraction Rs 1.00/page; STT Rs 29.40/hr (Rs 35.40 with diarization); TTS Bulbul V3 Rs 30 / 10k chars; translate Rs 20 / 10k chars (pay-as-you-go; Pro/Growth/Business plans cheaper) | Rs 100 credit on signup | OCR: partly - `jawaf_source.file_pages` but it also counts text-layer PDFs / Word files that never went to Sarvam (no flag says "OCR'd"); the Sarvam job id lives only in `jawaf_job.cursor`. STT: NOT recorded at all (only rate-limit counters: 6/min and 60/day per visitor, 15/min per IP, `apps/main/lib/jawaf/public.ts:353-355`) | Not found (unconfirmed). Doc-AI status returns `usage.pages_processed` per job - could be stored |
| **Cloudflare Workers AI** | Jawaf embeddings, `@cf/baai/bge-m3` (ingest chunks + one per visitor question) | `packages/jawaf/src/embed.ts:97` (REST, batch 16, 8k chars max); provider switch `JAWAF_EMBED_PROVIDER` (alt: self-hosted llama embed server, `embed.ts:52`) | Neurons | $0.011 per 1k neurons; bge-m3 = 1,075 neurons per M input tokens = **$0.012 per M tokens** | 10,000 neurons/day (about 9.3M bge-m3 tokens/day) | No (no token count kept for embeddings) | Cloudflare GraphQL Analytics - Workers AI dataset name UNCONFIRMED (introspect `https://api.cloudflare.com/client/v4/graphql`) |
| **Cloudflare Workers** | 4 Workers x 2 envs: boli-main, boli-admin, boli-web, boli-jobs (+ `-staging`) | `apps/*/wrangler.jsonc` | Requests + CPU ms | Paid $5/mo min; 10M req then $0.30/M; 30M CPU ms then $0.02/M CPU ms | (Paid plan includes the above) | No | GraphQL `workersInvocationsAdaptive` (requests, CPU time per script) |
| **Cloudflare Workflows** | Jawaf long jobs: read, file, draft, reindex, map, eval, rereads, digest (8 workflows per env) | `apps/jobs/wrangler.jsonc:31-39, 52-60`; used when `JOBS_RUNNER=workflow` | Requests + CPU (as Workers) + steps + storage | Steps 500k/mo incl then $0.80 per 100k; storage 1 GB-mo incl then $0.20/GB-mo (billing start date per Workflows changelog) | as left | `jawaf_job` rows (status, slices, started/finished) | GraphQL `workflowsAdaptiveGroups` / `workflowsAdaptive` |
| **Cloudflare Durable Objects** | `RateLimiter` in boli-jobs (exact public limits) | `apps/jobs/wrangler.jsonc:42,62` | Requests, GB-s, SQLite rows, storage | 1M req incl then $0.15/M; 400k GB-s incl then $12.50/M GB-s; rows written 50M incl then $1/M; storage 5 GB incl | as left | No | GraphQL `durableObjectsInvocationsAdaptiveGroups`, `durableObjectsPeriodicGroups`, `durableObjectsStorageGroups` |
| **Cloudflare R2** | `boli-files` (uploads: Jawaf files, avatars) + `boli-next-cache` (OpenNext incremental cache), each with a staging twin | `packages/storage/src/r2.ts` (SigV4 over fetch), bindings in `apps/{main,admin,web}/wrangler.jsonc` | GB-month + Class A/B ops | $0.015/GB-mo; Class A $4.50/M; Class B $0.36/M; egress free | 10 GB-mo, 1M A, 10M B per month | Partly: `jawaf_source.file_size` for Jawaf uploads; nothing for the cache bucket | GraphQL `r2StorageAdaptiveGroups`, `r2OperationsAdaptiveGroups` |
| **Cloudflare KV** | Not used (no `kv_namespaces` in any wrangler file) | - | - | - | - | - | - |
| **Neon Postgres** | The one database per environment (staging + local share one; prod its own) | `packages/db/src/client.ts:130,145` (neon HTTP) | CU-hours + storage GB-mo + egress | Launch $0.106/CU-hr, $0.35/GB-mo, 500 GB egress/project then $0.09/GB; Scale $0.222/CU-hr | Free: 100 CU-hr and 0.5-1 GB per project, compute pauses at cap | No | `GET /api/v2/consumption_history/v2/projects?org_id=...` (hourly/daily/monthly). Launch+ only; Free gets 403 |
| **eSewa** | Credit pack / plan checkout | `packages/payments/src/esewa.ts:73` checkout form, `:134` status verify | Per transaction (merchant agreement) | **No public merchant rate.** Secondary sources: 2-3.5% (unconfirmed) | - | `payment` row per checkout (`provider`, `amount_minor`, `status`, `raw` = last gateway answer). No fee column | None public |
| **Khalti** | Credit pack / plan checkout | `packages/payments/src/khalti.ts:39` initiate, `:74` lookup | Per transaction | Official tariff: "Rs 5 / Rs 10 per transaction" for KPG; gateway page says "according to the commercials"; secondary "from 1.5%" (unconfirmed) | - | Same `payment` row; Khalti's lookup answer is kept in `payment.raw` - check if it carries a `fee` field on live | None public |
| Razorpay / Cashfree / Stripe | Providers coded in `packages/payments/src/{razorpay,cashfree,stripe}.ts` | registry `packages/payments/src/registry.ts:11` | - | - | - | - | - |
| | | **No keys in any env file - inactive, cost 0** | | | | | |
| **Google OAuth** | Sign in with Google | `packages/auth/src/server.ts:103-104,166` | Free | $0 | - | n/a | n/a |
| **Self-hosted boli-chat (llama-server, Gemma 4 E4B)** | Kura chat, `/v1` API, Jawaf answers + fact drafting; optional self-hosted bge-m3 embed server | `packages/ai/src/boli.ts:68` (AI SDK, `LLAMA_BASE_URL` + `/v1`), `packages/jawaf/src/llm.ts:78` (raw fetch), `apps/gateway-go/internal/config/config.go:23-44` | Fixed: GPU box hours (today the owner's machine via tunnel, cost about 0) | Reference: RunPod L4 $0.44/hr community (~$321/mo) or $0.69/hr secure (~$504/mo); RunPod A4000/RTX 4000 serverless $0.58/hr (~$423/mo); Modal L4 ~$0.74/hr (~$541/mo always on, per second); Hetzner GEX45 (RTX PRO 4000 Blackwell 24 GB) EUR 214/mo + EUR 209 setup; GCP L4 ~$0.71/hr (unconfirmed) | - | YES, but as revenue: `inference_request` (input/output/reasoning tokens, `cost_micro`, latency) and `jawaf_message` (tokens, `cost_micro`). **`cost_micro` is what Boli CHARGES (credits, `packages/boli/src/boli.ts:82`), not what the GPU costs.** `ai_usage_log.cost_micro_usd` is the Claude-era meter | n/a (own box); a GPU host bill API would be per provider |

## Notes

### What the admin already shows
`apps/admin/lib/money-data.ts:82-84` and `home-data.ts:182-184` sum `inference_request.cost_micro` and
`jawaf_message.cost_micro`: that is credit spend by customers (revenue side). Nothing in admin shows what Boli PAYS a
vendor. `firecrawlCreditUsage()` is written and unused - the cheapest first win.

### What drives cost, by service (rough, at today's prices)
- **Firecrawl is the one usage cost that can surprise.** Customers pay Rs 1 per page only on a page's FIRST read
  after 20 free pages per bot (`packages/boli/src/jawaf.ts:12-24`). The **weekly re-read** (`JAWAF_LIMITS.rereadDays: 7`,
  `packages/jawaf/src/jobs/schedule.ts:44`) re-scrapes every included page with no `maxAge` and is never charged: a
  bot at the 200-page cap costs about 200 x 4.3 = **~860 credits a month** plus one map per read. Hobby (5,000 credits)
  covers about 5 full bots; Standard ($99, 100k) about 115. On Hobby a credit is ~$0.0038 (Rs ~0.5), on extra
  credits $0.005. Setting `maxAge` on re-reads, or a cheaper change check, would cut this.
- **Sarvam OCR** Rs 0.50/page (INR) vs the customer price of 2 credits (Rs 2 NPR) per file page - margin is fine.
  Pages per job capped at 10 by Sarvam; a retried submit makes one extra job (`steps.ts:296` comment).
- **Sarvam STT** is free to the visitor and unrecorded. A 30 s clip is about Rs 0.25 (INR); one visitor at the
  60/day limit is about Rs 15 a day. Cheap per clip, but it is the only unmetered per-visitor vendor call.
- **Workers AI bge-m3** at $0.012 per M tokens with ~9M tokens/day free is effectively free unless a big reindex.
- **Resend** free tier is 3,000/mo but **100/day** - a broadcast or a burst of sign-ups can hit the daily cap first.
- **Cloudflare** is mostly the $5 floor (Workers Paid covers Workers, DO, Workflows, KV allowances). R2 is cents.
- **Neon** depends on plan: CU-hours of prod + staging. Consumption API needs Launch or higher.
- **Payment gateways**: real rates are in the merchant agreements; nothing to scrape.
- **GPU** is the biggest future line and is FIXED (box hours), not per request: $320-540/mo for one L4-class always on.

### Ways to get ACTUAL numbers
1. Pull from vendor APIs (scheduled cron into a `vendor_usage_daily` table, or live on page load):
   Firecrawl credit-usage + historical; Resend `/usage`; Cloudflare GraphQL (Workers, R2, DO, Workflows; Workers AI
   dataset to confirm by introspection) - needs an API token with Account Analytics: Read (the current
   `CLOUDFLARE_AI_TOKEN` is "Workers AI: Read" only per `embed.ts` comment); Neon consumption API (needs a Neon API key
   and Launch+).
2. Meter it ourselves at the call site (one row per vendor call: service, operation, units, est. cost, workspace/bot):
   needed for Sarvam (no usage API found), STT clips, Firecrawl map + re-reads per bot, embedding tokens, emails sent.
3. Manual entries for flat bills that have no API: GPU box, Cloudflare $5, Neon plan, Resend plan, gateway fees
   (from settlement statements).

### Unknowns to ask the owner
- Which plan is each account on today (Firecrawl Free/Hobby? Resend Free/Pro? Neon Free/Launch? Cloudflare Workers
  Paid yes?) - prices and free tiers differ, and Neon Free blocks the consumption API.
- The eSewa and Khalti merchant rates from the signed agreements (not public).
- GPU plan: stay on the owner's machine via tunnel, or which host and when? A fixed monthly line or per hour?
- Currency for the view: vendors bill in USD (Firecrawl, Resend, Cloudflare, Neon), INR (Sarvam), NPR (gateways).
  Which exchange rates, and fixed or fetched?
- Pull from vendor APIs, meter ourselves, or both? Live on page open, or a daily snapshot table?
- Staging and production on separate vendor accounts or shared keys? (Same Cloudflare account is pinned; Firecrawl /
  Sarvam / Resend keys appear in both `.env` and `.env.local` - shared usage would mix staging into the numbers.)
- Should weekly re-reads keep re-scraping every page (uncharged Firecrawl spend), or use `maxAge` / skip unchanged?
- Is "cost so far" since launch, this billing month, or both (rule 9: name the window)?

### Sources (all seen 2026-12-03)
- Firecrawl: https://www.firecrawl.dev/pricing, https://docs.firecrawl.dev/billing,
  https://docs.firecrawl.dev/api-reference/endpoint/credit-usage,
  https://docs.firecrawl.dev/api-reference/endpoint/credit-usage-historical
- Resend: https://resend.com/pricing, https://resend.com/docs/api-reference/usage/retrieve-usage
- Sarvam: https://www.sarvam.ai/api-pricing
- Cloudflare: https://developers.cloudflare.com/workers/platform/pricing/,
  https://developers.cloudflare.com/workers-ai/platform/pricing/, https://developers.cloudflare.com/r2/pricing/,
  https://developers.cloudflare.com/analytics/graphql-api/features/data-sets/,
  https://developers.cloudflare.com/r2/platform/metrics-analytics/,
  https://developers.cloudflare.com/durable-objects/observability/graphql-analytics/,
  https://developers.cloudflare.com/workflows/observability/metrics-analytics/
- Neon: https://neon.com/pricing, https://neon.com/docs/guides/consumption-metrics
- Khalti: https://khalti.com/info/charges, https://khalti.com/payment-gateway/; eSewa: https://blog.esewa.com.np/esewa-tariffs;
  secondary: https://www.arjankc.com.np/blog/esewa-vs-khalti-payment-gateway-nepal
- GPU: https://www.runpod.io/pricing, https://modal.com/pricing, https://www.hetzner.com/dedicated-rootserver/matrix-gpu/;
  GCP L4 unconfirmed (https://cloud.google.com/compute/vm-instance-pricing did not render)
