-- Jawaf notification emails (plan/repo/polish/jawaf-complete-round.md task F): one sent-marker row per event, so each
-- email goes out once. Mirrors packages/db/src/schema/jawaf.ts (jawafEmailLog). Additive and idempotent - safe to run
-- twice:
--   pnpm --filter @repo/db sql scripts/jawaf-emails.sql            (preview)
--   pnpm --filter @repo/db sql scripts/jawaf-emails.sql --apply    (run; then run it again)

CREATE TABLE IF NOT EXISTS "jawaf_email_log" (
    "id" text PRIMARY KEY NOT NULL,
    "key" text NOT NULL,
    "workspace_id" text,
    "bot_id" text,
    "kind" text NOT NULL,
    "status" text DEFAULT 'sending' NOT NULL,
    "recipients" integer DEFAULT 0 NOT NULL,
    "error" text,
    "created_at" timestamp DEFAULT now() NOT NULL,
    "sent_at" timestamp
);

CREATE UNIQUE INDEX IF NOT EXISTS "jawaf_email_log_key_uq" ON "jawaf_email_log" ("key");
CREATE INDEX IF NOT EXISTS "jawaf_email_log_bot_idx" ON "jawaf_email_log" ("bot_id", "created_at");

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'jawaf_email_log_workspace_id_workspace_id_fk') THEN
        ALTER TABLE "jawaf_email_log" ADD CONSTRAINT "jawaf_email_log_workspace_id_workspace_id_fk"
            FOREIGN KEY ("workspace_id") REFERENCES "workspace"("id") ON DELETE CASCADE;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'jawaf_email_log_bot_id_jawaf_bot_id_fk') THEN
        ALTER TABLE "jawaf_email_log" ADD CONSTRAINT "jawaf_email_log_bot_id_jawaf_bot_id_fk"
            FOREIGN KEY ("bot_id") REFERENCES "jawaf_bot"("id") ON DELETE CASCADE;
    END IF;
END $$;
