# Inference engineering - the course brief

| | |
|---|---|
| **App / module** | `learn/inference-engineering` (a published artifact now; ShipIt HQ Learn later) |
| **Status** | Done (2026-12-03) |
| **Opened** | 2026-12-03 |
| **Last updated** | 2026-12-03 |
| **Files** | `docs/artifacts/inference-engineering.html` (page), `docs/artifacts/inference-engineering/chNN.html` (the glossary tab is built from the chapters' term lists) (one file per chapter, same multi-file setup as the Go course) |

## What was asked

Niraj, 2026-12-03: learn inference engineering properly, end to end - "how to do top notch inferencing" - from the
system-design side first (code only where it makes a point), with good examples, terms and terminology, all chapters
at once, a quiz at the end of each chapter, chapters as tabs. Is the hospital work inference? Yes: the hospital box is
inference engineering at the model-serving level (GPU, quantisation, a server such as vLLM or llama.cpp, batching many
staff, measuring speed, staying up); Sajilo is the application level (hosted APIs, routing, streaming, caching).
Later the course moves into ShipIt HQ (`~/Documents/nirajjha/shipithq/apps/main/content/learn/`) - keep that in mind,
do not wire it now.

## Decisions (owner picks, 2026-12-03)

- **Outline: 14 chapters in 4 parts.**
  - Part 1 Foundations: 1 What inference is (prefill vs decode, tokens) - 2 The numbers that matter (TTFT, TPOT,
    throughput, p50/p99) - 3 Why it is memory-bound (bandwidth, VRAM, the roofline) - 4 The KV cache (size maths,
    paging, reuse).
  - Part 2 Fast and cheap: 5 Quantization (FP16 / FP8 / INT4, GGUF, AWQ, the quality cost) - 6 Batching (static,
    continuous, chunked prefill) - 7 Decoding tricks (speculative decoding, prefix / prompt caching) - 8 Picking the
    model per request (routing, distillation, effort and length limits).
  - Part 3 Serving at scale: 9 Inference servers (llama.cpp, vLLM, SGLang, TensorRT-LLM) - 10 The serving system
    (gateway, queues, autoscaling, fallbacks) - 11 Measuring and capacity planning (load tests, cost per 1M tokens) -
    12 Quality under limits (evals, regressions, guards).
  - Part 4 Owning it: 13 Hardware and hosting (GPU tiers, cloud vs colocation vs on-prem) - 14 Sovereign deployment
    (the hospital box end to end).
- **Depth:** design-first, light maths you can do on paper (VRAM for a model, KV cache size, cost per million tokens);
  code only as short snippets.
- **Format:** one artifact, a tab per chapter, all 14 written at once; each chapter ends with a quiz (10-15 questions
  with explanations, score kept in the browser); a glossary tab with every term.
- **Running examples in every chapter:** Boli on the Mac (Gemma 4 E4B on llama.cpp behind the tunnel - measured: a
  /v1 answer in 1.5 s, Jawaf answers 4.6-7 s p50, 8,192 context, Workers AI bge-m3 embeddings); the hospital box (an
  RTX PRO 6000 server for ~200 staff - sizing, batching, uptime, updates; see `docs/artifacts/sovereign-hospital.html`);
  Sajilo at the application level (Haiku for voice, Sonnet for chat, effort low, 20-word voice replies, sentence
  streaming to TTS cut first audio from ~5 s to 3-4 s, on-phone answers for simple turns, provider fallbacks); big
  public services for contrast (continuous batching, disaggregated prefill / decode).

## Rules the builder follows

- The existing ShipIt Inference course (`shipithq/apps/main/content/learn/inference/`, chapters 1.1-4.4, builder
  focus) is a different course: do not duplicate it; link ideas where they meet.
- Boli's artifact style (`memory/boli-artifacts.md`): black text on light fills in diagrams, plain hyphens, no em
  dashes; publish with the Artifact tool after loading the artifact-design skill; record the URL in the memory file.
- Facts and numbers current to late 2026 (look up server and GPU facts with Context7 / web search; mark anything
  unverified); real measured Boli numbers from this repo's plans (`plan/repo/polish/*`, `ml/jawaf-eval`).

## Tasks

- [x] **1. Facts and measurements gathered**
  - Acceptance: server versions, GPU specs and prices from primary pages; a fresh measured run on the Mac.
  - Verified: release pages read for vLLM 0.34.0, SGLang 0.5.23, TensorRT-LLM 1.3.0, TGI (archived); NVIDIA, Apple and
    Claude price pages; Gemma 4 configs. Fresh Mac run (llama.cpp 1.0.0, E4B Q4_0, 8,192 ctx, port 8099, stopped after):
    1,035-token prompt TTFT 1.03 s cold / 0.077 s with 1,026 cached; 34 tok/s; 1 / 2 / 4 at once = 23.5 / 38.8 / 55.8
    tok/s total, TTFT 1.1 / 2.0 / 4.0 s; KV buffers 128 + 100 MiB, equal to the paper sum.
- [x] **2. Page, 14 chapters, quizzes (10-15 each), glossary**
  - Acceptance: a script checks every chapter for the seven parts, all four running examples, 10-15 questions with
    one right answer and a reason each, and no em or en dashes.
  - Verified: the check script found all parts and all four examples in 14 chapters, 12 questions each (168), one right and
    three wrong options plus a reason, 0 em or en dashes. Right answer uniquely longest in 46 of 168 after rewriting
    distractors (chance is 42).
- [x] **3. Looked at in a browser, desktop and 390px**
  - Verified: served locally and opened in Chrome (dark theme): 14 chapters, 12 questions and one diagram each, quiz click +
    tally, 3 calculators, 131 glossary entries, no diagram text collisions, all 14 diagrams looked at; in a 390px iframe
    all 16 views measured 390px wide. Not looked at in the light theme, nor on the published URL.
- [x] **4. Published; URL recorded in memory and here**
  - Verified: https://claude.ai/artifact/43ES33pPvaqByHxhTdviM8 (15 files, private), recorded in memory/boli-artifacts.md.

## Findings for the owner (nothing changed)

- Boli's /v1 price (Rs 2 in / Rs 6 out per 1M) recovers about a quarter of a rented RTX PRO 6000's cost at full load
  with the 26B model (public benchmark, $2.50/h, Rs 140/$). E4B on that card is not measured.
- RTX PRO 6000 is now $16,000 (2 Dec 2026); `sovereign-hospital.html` still says $13,250 (June).
- Sajilo `lib/munshi/model.ts` falls back only on 401/403, not on 429, 5xx or timeouts.
