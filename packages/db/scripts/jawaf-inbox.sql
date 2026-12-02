-- Jawaf Conversations + Contacts in apps/main (plan/repo/polish/jawaf-complete-round.md task B): "Mark handled" on a
-- conversation and "Assign to" on a contact. Mirrors packages/db/src/schema/jawaf.ts. Additive and idempotent - safe
-- to run twice:
--   pnpm --filter @repo/db sql scripts/jawaf-inbox.sql            (preview)
--   pnpm --filter @repo/db sql scripts/jawaf-inbox.sql --apply    (run; then run it again)

ALTER TABLE "jawaf_conversation" ADD COLUMN IF NOT EXISTS "handled_at" timestamp;
ALTER TABLE "jawaf_conversation" ADD COLUMN IF NOT EXISTS "handled_by_id" text;
ALTER TABLE "jawaf_contact" ADD COLUMN IF NOT EXISTS "assigned_to_id" text;

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'jawaf_conversation_handled_by_id_user_id_fk') THEN
        ALTER TABLE "jawaf_conversation" ADD CONSTRAINT "jawaf_conversation_handled_by_id_user_id_fk"
            FOREIGN KEY ("handled_by_id") REFERENCES "user"("id") ON DELETE SET NULL;
    END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'jawaf_contact_assigned_to_id_user_id_fk') THEN
        ALTER TABLE "jawaf_contact" ADD CONSTRAINT "jawaf_contact_assigned_to_id_user_id_fk"
            FOREIGN KEY ("assigned_to_id") REFERENCES "user"("id") ON DELETE SET NULL;
    END IF;
END $$;
