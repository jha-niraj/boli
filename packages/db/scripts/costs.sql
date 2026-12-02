-- Admin System > Costs (plan/repo/polish/jawaf-complete-round.md task G): vendor_usage, vendor_price, fx_rate, plus
-- the list prices seen 2026-12-03 and starting exchange rates. Additive and idempotent - safe to run twice:
--   pnpm --filter @repo/db sql scripts/costs.sql            (preview)
--   pnpm --filter @repo/db sql scripts/costs.sql --apply    (write)
-- Money is millionths of the vendor currency (cost_micro, *_micro); a rate is quote units per base unit times 1e6.

CREATE TABLE IF NOT EXISTS "vendor_usage" (
    "id" text PRIMARY KEY NOT NULL,
    "service" text NOT NULL,
    "operation" text NOT NULL,
    "units" integer NOT NULL,
    "currency" text NOT NULL,
    "cost_micro" bigint DEFAULT 0 NOT NULL,
    "workspace_id" text REFERENCES "workspace"("id") ON DELETE SET NULL,
    "bot_id" text REFERENCES "jawaf_bot"("id") ON DELETE SET NULL,
    "job_id" text,
    "ref" text,
    "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "vendor_usage_ref_uq" ON "vendor_usage" ("ref");
CREATE INDEX IF NOT EXISTS "vendor_usage_created_idx" ON "vendor_usage" ("created_at");
CREATE INDEX IF NOT EXISTS "vendor_usage_service_created_idx" ON "vendor_usage" ("service", "created_at");
CREATE INDEX IF NOT EXISTS "vendor_usage_bot_created_idx" ON "vendor_usage" ("bot_id", "created_at");

CREATE TABLE IF NOT EXISTS "vendor_price" (
    "id" text PRIMARY KEY NOT NULL,
    "service" text NOT NULL,
    "plan_name" text NOT NULL,
    "currency" text NOT NULL,
    "monthly_fee_micro" bigint DEFAULT 0 NOT NULL,
    "included_units" integer DEFAULT 0 NOT NULL,
    "extra_price_micro" bigint DEFAULT 0 NOT NULL,
    "extra_per_units" integer DEFAULT 1 NOT NULL,
    "effective_from" timestamp NOT NULL,
    "note" text,
    "created_by_id" text,
    "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "vendor_price_service_from_uq" ON "vendor_price" ("service", "effective_from");

CREATE TABLE IF NOT EXISTS "fx_rate" (
    "id" text PRIMARY KEY NOT NULL,
    "base" text NOT NULL,
    "quote" text NOT NULL,
    "rate_e6" bigint NOT NULL,
    "effective_from" timestamp NOT NULL,
    "note" text,
    "created_by_id" text,
    "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "fx_rate_pair_from_uq" ON "fx_rate" ("base", "quote", "effective_from");

-- List prices seen 2026-12-03 (research_notes/integration-costs-2026-12.md). In force from 2026-01-01 so every row is
-- priced. The owner confirms the plan in admin (System > Costs > Prices) and adds a new row when it differs.
-- Firecrawl Free (the owner's plan, 2026-12-03): USD 0, 1,000 credits a month (Firecrawl's own count), no paid extra credits - every row costs 0.
-- When the plan changes, save the new one in System > Costs > Prices (Hobby was USD 19 / 5,000, extra USD 5 per 1,000).
INSERT INTO "vendor_price" ("id", "service", "plan_name", "currency", "monthly_fee_micro", "included_units", "extra_price_micro", "extra_per_units", "effective_from", "note")
VALUES ('seed-price-firecrawl', 'firecrawl', 'Free', 'USD', 0, 1000, 0, 1000, '2026-01-01 00:00:00', 'Owner is on the free plan (2026-12-03)')
ON CONFLICT DO NOTHING;
-- Sarvam Document Intelligence (Parse), pay as you go: Rs 0.50 a page.
INSERT INTO "vendor_price" ("id", "service", "plan_name", "currency", "monthly_fee_micro", "included_units", "extra_price_micro", "extra_per_units", "effective_from", "note")
VALUES ('seed-price-sarvam-ocr', 'sarvam_ocr', 'Pay as you go', 'INR', 0, 0, 500000, 1, '2026-01-01 00:00:00', 'List price seen 2026-12-03')
ON CONFLICT DO NOTHING;
-- Sarvam speech to text (saaras), pay as you go: Rs 29.40 an hour of audio.
INSERT INTO "vendor_price" ("id", "service", "plan_name", "currency", "monthly_fee_micro", "included_units", "extra_price_micro", "extra_per_units", "effective_from", "note")
VALUES ('seed-price-sarvam-stt', 'sarvam_stt', 'Pay as you go', 'INR', 0, 0, 29400000, 3600, '2026-01-01 00:00:00', 'List price seen 2026-12-03')
ON CONFLICT DO NOTHING;

-- Starting exchange rates - the owner confirms them in admin. INR -> NPR is the fixed peg (1.60).
INSERT INTO "fx_rate" ("id", "base", "quote", "rate_e6", "effective_from", "note")
VALUES ('seed-fx-usd-npr', 'USD', 'NPR', 142000000, '2026-01-01 00:00:00', 'Starting rate - confirm')
ON CONFLICT DO NOTHING;
INSERT INTO "fx_rate" ("id", "base", "quote", "rate_e6", "effective_from", "note")
VALUES ('seed-fx-usd-inr', 'USD', 'INR', 88750000, '2026-01-01 00:00:00', 'Starting rate - confirm')
ON CONFLICT DO NOTHING;
INSERT INTO "fx_rate" ("id", "base", "quote", "rate_e6", "effective_from", "note")
VALUES ('seed-fx-inr-npr', 'INR', 'NPR', 1600000, '2026-01-01 00:00:00', 'The fixed peg')
ON CONFLICT DO NOTHING;
