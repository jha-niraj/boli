-- Admin Jawaf > Demos (plan/repo/polish/jawaf-complete-round.md task D, next-fixes 5): a new demo starts at the stage
-- "building" (the bot is being made, nothing sent yet) instead of "sent". Mirrors packages/db/src/schema/jawaf.ts
-- (JAWAF_PROSPECT_STAGES, jawaf_prospect.stage default). The column is plain text, so no existing row changes; only the
-- default moves. Idempotent - safe to run twice:
--   pnpm --filter @repo/db sql scripts/jawaf-prospect-building.sql            (preview)
--   pnpm --filter @repo/db sql scripts/jawaf-prospect-building.sql --apply    (run; then run it again)

ALTER TABLE "jawaf_prospect" ALTER COLUMN "stage" SET DEFAULT 'building';
