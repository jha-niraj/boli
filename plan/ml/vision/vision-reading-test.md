# Vision: can our own open model read documents?

| | |
|---|---|
| **App / module** | `ml/vision` |
| **Status** | In progress |
| **Opened** | 2026-12-09 |
| **Last updated** | 2026-12-09 |
| **Files** | `~/Documents/nirajjha/vision-samples/` (samples, outside the repo), `ml/vision/` (test script, to come) |

## What was asked

Niraj, 2026-12-08/09, after the Niti post (a local agent for Indian CA firms: Qwen3 for reasoning, Qwen2.5-VL for
vision, both on Ollama, operating Tally through screenshots): collect 30-50 sample documents from the internet into a
folder beside boli, then test whether our own open model can read them, and decide the next steps (fine-tune, other
models, a product). Context: Boli runs Gemma 4 E4B with `--no-mmproj`, i.e. vision switched off; Sarvam OCR is the
only allowed closed exception (interim) and a local vision model would replace it.

## Tasks

- [x] **1. Samples collected (30-50, with right answers where possible)**
  - Acceptance: public, research-licensed or government documents only, no real personal data; a SOURCES.md listing
    origin and licence of each set; truth files beside the images.
  - Verified: 39 images in ~/Documents/nirajjha/vision-samples (SOURCES.md): 15 CORD receipts (CC BY 4.0), 7 synthetic
    invoices (MIT), 8 FUNSD forms (research), 9 IRD pages (8 of the Economic Act 2083 application forms PDF + the bill
    notice; ird.gov.np's old /public/pdf links now 404, found the real ones through the site in Chrome). 10 Nepali
    lines from himalaya-ai/nepali-deva-ocr-eval were downloaded then removed: no licence stated, and the earlier
    docintel set (plan/repo/ml/docintel-testset.md, 39 Nepal government documents) left it out for the same reason.
- [x] **2. Test script** - `ml/docintel/fields/run_fields.py` (stdlib): any OpenAI-style vision server; JSON mode for
  receipts / invoices scored field by field (numbers by digits only), word recall for forms, Nepali pages saved for an
  eye check; thinking off (`chat_template_kwargs.enable_thinking=false`) and repeat_penalty 1.1.
  - Verified: smoke run on one receipt (3.5 s, all fields right). First full run had thinking leak into the answer
    (forms 22%, Nepali pages looping to the 2,500-token cap) - kept as results/gemma4-e4b-thinking-leak.json; fixed.
- [x] **3. Run Gemma 4 E4B with vision on** (llama.cpp without `--no-mmproj`), record accuracy and seconds per page.
  - Verified (2026-12-09, Mac M5 16 GB, llama-server port 8099, Gemma 4 E4B Q4_0 + mmproj Q8_0, stopped after):
    receipts total 14/14, subtotal 9/11, tax 4/6, item prices 25/26, median 4.9 s; invoices invoice no / date / client
    tax id / three totals 7/7, seller tax id 6/7, **IBAN 2/7** (drops and changes characters in long codes), item
    prices 26/27, median 19.5 s; old forms 958/1,420 words = 67%, median 10.9 s; Nepali IRD pages: clean Devanagari,
    10.9-17.4 s, but the year **२०८३ read as २०६३** and २०८२/८३ as २०६२/६३, words dropped or swapped, and pages cut
    short (320-528 tokens for a full page). Results: ml/docintel/fields/results/gemma4-e4b-*.
- [ ] **4. Compare** with one stronger open vision model (Qwen3-VL small) and, for Nepali, Sarvam OCR on the same set.
  - Verified:
- [ ] **5. Findings + next steps for the owner** (fine-tune with LoRA? which model? which product: Nepali bills / VAT,
  hospital reports, Tally-style screen use).
  - Verified:
