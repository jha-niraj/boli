# Plan index

One row per doc. Status: Planned / In progress / Done / Dropped.

| Doc | Status | Opened | Summary |
|---|---|---|---|
| [repo/ui/clean-controls.md](repo/ui/clean-controls.md) | Done | 2026-11-23 | Runable-clean controls: 36px, soft menus, split button, chips, filter sheet, one account menu (hover), the AI start screen, docs/clean-ui |
| [repo/base/base-refresh.md](repo/base/base-refresh.md) | In progress | 2026-11-23 | Everything learned in five apps brought into the base: Cloudflare + Neon, shell, UI, auth, profile, AI page, packages, rules |
| [main/notes/notes-module.md](main/notes/notes-module.md) | In progress | 2026-11-23 | Notes: the reference list module (grid, filters in the URL, keep-open sheet, StatBand + chart, CSV/PDF) |
| [main/settings/settings-hub.md](main/settings/settings-hub.md) | In progress | 2026-11-23 | Settings hub (notifications, appearance, accounts, AI usage), /notifications, /home, /welcome, /help |
| [main/billing/payments-and-billing.md](main/billing/payments-and-billing.md) | In progress | 2026-11-25 | eSewa, Khalti, Razorpay, Cashfree, Stripe behind one interface; prepaid periods, auto-renew, credits; settings/billing + admin billing |
| [repo/ml/model-spike.md](repo/ml/model-spike.md) | In progress | 2026-11-23 | Which open Nepali STT/TTS model runs best on the Mac CPU, then a free Hugging Face Space deploy |
| [repo/ml/small-llm.md](repo/ml/small-llm.md) | Planned | 2026-11-23 | Own small chat model (Gemma 4 / Qwen 3.5, local and Workers AI) for everyday tasks, Claude for heavy ones |
| [repo/platform/inference-platform.md](repo/platform/inference-platform.md) | Planned | 2026-11-23 | Boli inference platform: open chat behind our own API keys (gateway + developer page), then fine-tune, hosting, speech |
| [main/platform/platform-v0.md](main/platform/platform-v0.md) | Planned (ready) | 2026-11-24 | Platform v0: sign up, 100 credits, API keys, playground, usage, billing, landing; OpenAI-compatible /v1 API |
| [main/design/design-pass-v1.md](main/design/design-pass-v1.md) | Planned | 2026-11-24 | Design pass from owner feedback: shell alignment, no red, logo + font options on /design, Sarvam-grade landing/about/docs, eSewa/Khalti sandbox |
| [repo/ml/docintel-testset.md](repo/ml/docintel-testset.md) | Done | 2026-11-24 | Stage 0 document reader measured on ~30 real public Nepali documents: CER, digit accuracy, Preeti trap, next steps |
| [web/site/web-split.md](web/site/web-split.md) | In progress | 2026-11-24 | Split the public site into apps/web (bolihq.com), shared packages, mega-menu nav, Blog/Models/Guides/Changelog, SEO |
| [web/site/content-seo.md](web/site/content-seo.md) | In progress | 2026-11-24 | apps/web content SEO to gurukulhq level: authors, topics, takeaways, FAQs, Service schema, RSS, markdown for agents |
| [gateway-go/v1/chat-completions-port.md](gateway-go/v1/chat-completions-port.md) | In progress | 2026-11-24 | Experimental Go port of POST /v1/chat/completions (apps/gateway-go, :3110) plus a Go course artifact taught through it |
| [main/kura/kura-message-actions.md](main/kura/kura-message-actions.md) | Done | 2026-11-24 | Kura: icon-only panel toggle at the end, thinking steps checked live, copy and like / dislike under replies |
| [main/jawaf/jawaf-v1.md](main/jawaf/jawaf-v1.md) | In progress | 2026-11-25 | Jawaf v1: workspaces + members, Sarvam-style product rail, the business answer product (knowledge, playground, public link + QR, widget, API), admin restyle and demo bots |
| [web/site/products-pages.md](web/site/products-pages.md) | In progress | 2026-11-25 | Public /products index and the /jawaf and /kura landing pages (no reviews until real pilots); round 2 show-don't-tell redesign |
| [web/site/site-redesign-hearagent.md](web/site/site-redesign-hearagent.md) | In progress | 2026-12-10 | Notch nav with a morphing mega panel, real-UI landing sections, finer hero people, every public page in the same patterns |
| [web/site/business-story.md](web/site/business-story.md) | Done in code, deploy pending | 2026-12-21 | The business story: the landing (your business, its own AI) and the Enterprise pricing page |
| [web/site/landing-clay.md](web/site/landing-clay.md) | Done | 2026-12-21 | The landing in clay (learned from Dailo Krishi): the valley hero video, clay people, the model card story, two-door pricing |
| [web/site/product-pages-clay.md](web/site/product-pages-clay.md) | Done | 2026-12-21 | Jawaf, Kura, Products, Enterprise and Pricing in the landing's clay look |
| [admin/jawaf/admin-v1.md](admin/jawaf/admin-v1.md) | In progress | 2026-11-25 | Admin v1: module rail like main, Home, Jawaf demos + claims + all bots + tools, Inbox for pilot requests and feedback |
| [repo/jobs/jobs-worker.md](repo/jobs/jobs-worker.md) | In progress | 2026-11-25 | boli-jobs Worker (apps/jobs): Workflows for every Jawaf long job, the RateLimiter Durable Object, JOBS_RUNNER=workflow\|local, the engine moved to packages/jawaf |
| [repo/ui/searchable-selector.md](repo/ui/searchable-selector.md) | In progress | 2026-11-25 | Shared searchable ComboSelect with Other, Nepal provinces / districts / cities and sectors, applied to admin demos and the web contact pilot form |
| [repo/launch/staging-deploy.md](repo/launch/staging-deploy.md) | In progress | 2026-11-29 | First staging deploy: boli-* Workers on gurukul's account, boli.gurukulhq.com + boli-app.gurukulhq.com, R2 buckets, Mac model via named tunnel; owner checklist in docs/deploy.md |
| [repo/email/email-design.md](repo/email/email-design.md) | Done | 2026-11-30 | Every mail in Boli's look: lockup, Dhaka strip, pixel Himalaya (PNG from the brand components), preview script, AGENTS.md section 15 Email |
| [repo/polish/staging-polish-jawaf-live.md](repo/polish/staging-polish-jawaf-live.md) | Done | 2026-12-03 | Needs-you rounding, 14-row list ceilings, People tabs, filter chip anchor, spinners in admin buttons, admin Home rail + Kura/Jawaf charts, Jawaf end to end on staging with a gurukulhq test bot and eval |
| [repo/polish/next-fixes.md](repo/polish/next-fixes.md) | Collecting | 2026-12-03 | Staging end-to-end findings: build log noise, admin Open in Jawaf, double site map, flicker, setup emails, Share and Insights to build, go-live missing, soft 404, draft quality |
| [repo/polish/jawaf-complete-round.md](repo/polish/jawaf-complete-round.md) | In progress | 2026-12-03 | Jawaf placeholders built (Share/go live, Conversations, Contacts, Insights, Data), staging fixes, setup + chat emails, admin Costs (Firecrawl, Sarvam), cheaper re-reads - in agent waves |
| [learn/inference-engineering-course.md](learn/inference-engineering-course.md) | Done | 2026-12-03 | Inference engineering course artifact: 14 chapters in 4 parts, quizzes, glossary; Boli on the Mac, the hospital box and Sajilo as running examples |
| [ml/swar/swar-study.md](ml/swar/swar-study.md) | Parked | 2026-12-17 | Swar study: bench open Nepali speech to text and voices (Caramel-2 included), serve the best on the Mac, a tiny voice from scratch, then fine-tune on our recordings; after Jawaf voice + Kura tools |
| [main/jawaf/jawaf-voice.md](main/jawaf/jawaf-voice.md) | In progress (first call) | 2026-12-17 | Jawaf voice from Relay: one shared Sarvam agent with facts per call, Practice call + Call us, calls in Conversations reviewed by boli-chat with credits recorded, general bookings (hold by default) |
| [main/kura/kura-tools.md](main/kura/kura-tools.md) | In progress (round 4) | 2026-12-17 | Kura reads and changes Jawaf after a yes: tools on boli-chat, cards in the column, bot chip, knowledge / calls / bookings / contacts / web tools, a 40-prompt eval |
| [repo/qa/staging-walk-2026-12-21.md](repo/qa/staging-walk-2026-12-21.md) | Done - one billing fix to deploy | 2026-12-21 | Walk web, main and admin on staging; one list of what is off; fix at once |
