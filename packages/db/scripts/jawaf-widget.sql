-- Jawaf website chat bubble (plan/repo/polish/jawaf-complete-round.md task I2): the websites allowed to show a bot's
-- bubble. Null = never edited (the setup website is used). Mirrors packages/db/src/schema/jawaf.ts. Additive and
-- idempotent - safe to run twice:
--   pnpm --filter @repo/db sql scripts/jawaf-widget.sql            (preview)
--   pnpm --filter @repo/db sql scripts/jawaf-widget.sql --apply    (run; then run it again)

ALTER TABLE "jawaf_bot" ADD COLUMN IF NOT EXISTS "widget_sites" jsonb;
