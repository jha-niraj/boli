-- Kura's running conversation summary (plan/main/kura/kura-tools.md task 17): a request sends this summary plus only the
-- last 3 exchanges word for word. Shape: { lines: { at, text, source: 'tool' | 'note' | 'asked' }[], earlier?, turns }.
-- NULL = not built yet (an older chat): the route builds it once from the stored rows on its next turn.
-- Additive and idempotent - safe to run twice. On a FRESH database `ALLOW_DB_PUSH=1 pnpm db:push` creates it instead.

ALTER TABLE "ai_conversation" ADD COLUMN IF NOT EXISTS "summary" jsonb;
