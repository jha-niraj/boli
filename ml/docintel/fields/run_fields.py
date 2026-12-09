"""Field extraction test: can a local open vision model pull exact fields out of receipts, invoices and forms?

Complements ml/docintel/testset (Nepal government notices, transcription + digits). This set has RIGHT ANSWERS for
fields (plan/ml/vision/vision-reading-test.md):
  receipts-cord/   15 receipts   -> total, subtotal, tax, item prices          (CORD v2, CC BY 4.0)
  invoices/         7 invoices   -> invoice no, date, tax ids, IBAN, totals    (katanaml invoices, MIT)
  forms-funsd/      8 old forms  -> share of the page's words read             (FUNSD, research use)
  nepal/ird-pages/  9 IRD pages  -> transcription saved for an eye check, timed (Government of Nepal)

The images live outside git: --samples (default ~/Documents/nirajjha/vision-samples). Any OpenAI-style server with
image input works (llama-server WITH its mmproj). Key from LLAMA_API_KEY if the server wants one; never printed.

Usage:
  python3 ml/docintel/fields/run_fields.py --base http://127.0.0.1:8099 --label gemma4-e4b
  python3 ml/docintel/fields/run_fields.py --label qwen3-vl-8b --only receipts-cord --limit 3

Writes ml/docintel/fields/results/<label>.json (per document: output, scores, seconds, tokens) and the IRD
transcriptions to results/<label>-ird/. Standard library only.
"""

import argparse
import base64
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent

RECEIPT_PROMPT = (
    "Read this receipt. Return JSON only: "
    '{"items":[{"name":string,"qty":string,"price":string}],"subtotal":string|null,"tax":string|null,"total":string|null}. '
    "Copy every number exactly as printed (keep its separators). Use null when a field is not on the receipt."
)
INVOICE_PROMPT = (
    "Read this invoice. Return JSON only: "
    '{"invoice_no":string,"invoice_date":string,"seller_tax_id":string,"client_tax_id":string,"iban":string,'
    '"items":[{"description":string,"qty":string,"net_price":string,"gross_worth":string}],'
    '"total_net_worth":string,"total_vat":string,"total_gross_worth":string}. '
    "Copy every value exactly as printed. Use null when a field is not on the invoice."
)
FORM_PROMPT = "Transcribe every word on this scanned form, in reading order, as plain text. Do not add anything."
NEPALI_PROMPT = (
    "Transcribe this Nepali government document page exactly, as Markdown. Keep Nepali in Devanagari exactly as "
    "written (including Nepali digits), keep English as written. Do not translate, summarise or add anything."
)


def digits(v) -> str:
    """Numbers compared by digits only: '11,000' = '11.000' = '11000'; '$ 978,12' = '978.12'."""
    return re.sub(r"\D", "", str(v or ""))


def norm(v) -> str:
    return re.sub(r"\s+", "", str(v or "")).lower()


def call(base: str, key: str | None, prompt: str, image: Path, json_mode: bool, max_tokens: int) -> dict:
    b64 = base64.b64encode(image.read_bytes()).decode()
    body = {
        "model": "local",
        "temperature": 0,
        "max_tokens": max_tokens,
        # Thinking off (Gemma 4 otherwise writes its plan into the answer); a light penalty against "आय आय आय" loops.
        "chat_template_kwargs": {"enable_thinking": False},
        "repeat_penalty": 1.1,
        "messages": [{"role": "user", "content": [
            {"type": "image_url", "image_url": {"url": f"data:image/jpeg;base64,{b64}"}},
            {"type": "text", "text": prompt},
        ]}],
    }
    if json_mode:
        body["response_format"] = {"type": "json_object"}
    req = urllib.request.Request(f"{base}/v1/chat/completions", data=json.dumps(body).encode(), method="POST",
                                 headers={"content-type": "application/json", **({"authorization": f"Bearer {key}"} if key else {})})
    t = time.time()
    with urllib.request.urlopen(req, timeout=600) as r:
        j = json.load(r)
    return {
        "text": j["choices"][0]["message"]["content"] or "",
        "finish": j["choices"][0].get("finish_reason"),
        "seconds": round(time.time() - t, 2),
        "tokens_in": j.get("usage", {}).get("prompt_tokens"),
        "tokens_out": j.get("usage", {}).get("completion_tokens"),
    }


def parse_json(text: str) -> dict:
    m = re.search(r"\{.*\}", text, re.S)
    try:
        return json.loads(m.group(0)) if m else {}
    except json.JSONDecodeError:
        return {}


def as_list(v) -> list:
    return v if isinstance(v, list) else [v] if isinstance(v, dict) else []


def score_receipt(truth: dict, out: dict) -> dict:
    tot, sub = truth.get("total", {}) or {}, truth.get("sub_total", {}) or {}
    checks = {}
    if tot.get("total_price"):
        checks["total"] = digits(out.get("total")) == digits(tot["total_price"])
    if sub.get("subtotal_price"):
        checks["subtotal"] = digits(out.get("subtotal")) == digits(sub["subtotal_price"])
    if sub.get("tax_price"):
        checks["tax"] = digits(out.get("tax")) == digits(sub["tax_price"])
    want = [digits(i.get("price")) for i in as_list(truth.get("menu")) if digits(i.get("price"))]
    got = [digits(i.get("price")) for i in as_list(out.get("items")) if isinstance(i, dict)]
    found = 0
    for p in want:
        if p in got:
            got.remove(p)
            found += 1
    return {"fields": checks, "item_prices": [found, len(want)]}


def score_invoice(truth: dict, out: dict) -> dict:
    h, s = truth.get("header", {}), truth.get("summary", {})
    checks = {
        "invoice_no": norm(out.get("invoice_no")) == norm(h.get("invoice_no")),
        "invoice_date": norm(out.get("invoice_date")) == norm(h.get("invoice_date")),
        "seller_tax_id": norm(out.get("seller_tax_id")) == norm(h.get("seller_tax_id")),
        "client_tax_id": norm(out.get("client_tax_id")) == norm(h.get("client_tax_id")),
        "iban": norm(out.get("iban")) == norm(h.get("iban")),
        "total_net_worth": digits(out.get("total_net_worth")) == digits(s.get("total_net_worth")),
        "total_vat": digits(out.get("total_vat")) == digits(s.get("total_vat")),
        "total_gross_worth": digits(out.get("total_gross_worth")) == digits(s.get("total_gross_worth")),
    }
    want = [digits(i.get("item_gross_worth")) for i in truth.get("items", [])]
    got = [digits(i.get("gross_worth")) for i in as_list(out.get("items")) if isinstance(i, dict)]
    found = sum(1 for p in want if p in got)
    return {"fields": checks, "item_prices": [found, len(want)]}


def score_form(truth: dict, text: str) -> dict:
    words = [w.lower().strip(".,:;()'\"") for w in truth.get("words", [])]
    words = [w for w in words if len(w) > 1]
    pool = re.findall(r"\S+", text.lower())
    pool = [w.strip(".,:;()'\"") for w in pool]
    bag: dict[str, int] = {}
    for w in pool:
        bag[w] = bag.get(w, 0) + 1
    found = 0
    for w in words:
        if bag.get(w, 0) > 0:
            bag[w] -= 1
            found += 1
    return {"words": [found, len(words)]}


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--base", default=os.environ.get("LLAMA_BASE_URL", "http://127.0.0.1:8099"))
    ap.add_argument("--label", required=True)
    ap.add_argument("--samples", default=str(Path.home() / "Documents/nirajjha/vision-samples"))
    ap.add_argument("--only", default="")
    ap.add_argument("--limit", type=int, default=0)
    a = ap.parse_args()
    key = os.environ.get("LLAMA_API_KEY") or None
    root = Path(a.samples)
    kinds = [
        ("receipts-cord", RECEIPT_PROMPT, True, 1200),
        ("invoices", INVOICE_PROMPT, True, 1500),
        ("forms-funsd", FORM_PROMPT, False, 1500),
        ("nepal/ird-pages", NEPALI_PROMPT, False, 2500),
    ]
    out_dir = HERE / "results"
    (out_dir / f"{a.label}-ird").mkdir(parents=True, exist_ok=True)
    rows = []
    for folder, prompt, json_mode, max_tokens in kinds:
        if a.only and a.only != folder:
            continue
        images = sorted((root / folder).glob("*.jpg"))
        if a.limit:
            images = images[: a.limit]
        for img in images:
            try:
                r = call(a.base.rstrip("/"), key, prompt, img, json_mode, max_tokens)
            except (urllib.error.URLError, TimeoutError) as e:
                print(f"{folder}/{img.name}: failed ({e})", file=sys.stderr)
                rows.append({"kind": folder, "file": img.name, "error": str(e)})
                continue
            truth_file = img.with_name(img.stem + ".truth.json")
            truth = json.loads(truth_file.read_text()) if truth_file.exists() else {}
            row = {"kind": folder, "file": img.name, **{k: r[k] for k in ("seconds", "tokens_in", "tokens_out", "finish")}}
            if folder == "receipts-cord":
                parsed = parse_json(r["text"])
                row.update(score_receipt(truth, parsed), output=parsed or r["text"])
            elif folder == "invoices":
                parsed = parse_json(r["text"])
                row.update(score_invoice(truth, parsed), output=parsed or r["text"])
            elif folder == "forms-funsd":
                row.update(score_form(truth, r["text"]), output=r["text"])
            else:
                (out_dir / f"{a.label}-ird" / f"{img.stem}.md").write_text(r["text"])
                row["output_chars"] = len(r["text"])
            rows.append(row)
            print(f"{folder}/{img.name}: {r['seconds']}s {json.dumps({k: row[k] for k in ('fields', 'item_prices', 'words') if k in row})}")
    (out_dir / f"{a.label}.json").write_text(json.dumps(rows, ensure_ascii=False, indent=1))
    summarise(rows, a.label)


def summarise(rows: list, label: str) -> None:
    print(f"\n== {label}")
    for kind in ("receipts-cord", "invoices", "forms-funsd", "nepal/ird-pages"):
        rs = [r for r in rows if r["kind"] == kind and "error" not in r]
        if not rs:
            continue
        secs = sorted(r["seconds"] for r in rs)
        line = f"{kind}: {len(rs)} docs, median {secs[len(secs) // 2]}s"
        if kind in ("receipts-cord", "invoices"):
            per: dict[str, list[int]] = {}
            for r in rs:
                for k, ok in r["fields"].items():
                    per.setdefault(k, [0, 0])
                    per[k][0] += int(ok)
                    per[k][1] += 1
            items = [sum(r["item_prices"][0] for r in rs), sum(r["item_prices"][1] for r in rs)]
            line += " | " + ", ".join(f"{k} {v[0]}/{v[1]}" for k, v in per.items()) + f", item prices {items[0]}/{items[1]}"
        elif kind == "forms-funsd":
            w = [sum(r["words"][0] for r in rs), sum(r["words"][1] for r in rs)]
            line += f" | words read {w[0]}/{w[1]} = {w[0] / max(w[1], 1):.0%}"
        else:
            line += f" | transcriptions in results/{label}-ird/ (check by eye)"
        print(line)


if __name__ == "__main__":
    main()
