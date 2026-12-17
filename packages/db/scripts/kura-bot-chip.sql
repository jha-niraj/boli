-- Kura bot chip (plan/main/kura/kura-tools.md task 2): the Jawaf bot a Kura chat is about. NULL = "Normal" chat.
-- A deleted bot leaves the chat on Normal (ON DELETE SET NULL).
-- Additive and idempotent - safe to run twice. On a FRESH database `ALLOW_DB_PUSH=1 pnpm db:push` creates this instead.

ALTER TABLE "ai_conversation" ADD COLUMN IF NOT EXISTS "bot_id" text REFERENCES "jawaf_bot"("id") ON DELETE SET NULL;
