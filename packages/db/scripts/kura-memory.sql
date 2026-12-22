-- Kura memory (plan/main/kura/kura-tools.md task 19): what a person ('user' scope) or a workspace ('workspace' scope)
-- asked Kura to remember. Mirrors packages/db/src/schema/kura-memory.ts.
-- Additive and idempotent - safe to run twice:
--   pnpm --filter @repo/db sql scripts/kura-memory.sql            (preview)
--   pnpm --filter @repo/db sql scripts/kura-memory.sql --apply    (run; then run it again)

CREATE EXTENSION IF NOT EXISTS vector;

CREATE TABLE IF NOT EXISTS "kura_memory" (
    "id" text PRIMARY KEY,
    "workspace_id" text NOT NULL REFERENCES "workspace"("id") ON DELETE CASCADE,
    "scope" text NOT NULL,
    "user_id" text REFERENCES "user"("id") ON DELETE CASCADE,
    "kind" text NOT NULL DEFAULT 'fact',
    "text" text NOT NULL,
    "pinned" boolean NOT NULL DEFAULT false,
    "embedding" vector(1024),
    "status" text NOT NULL DEFAULT 'active',
    "created_by" text REFERENCES "user"("id") ON DELETE SET NULL,
    "created_at" timestamp NOT NULL DEFAULT now(),
    "updated_at" timestamp NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS "kura_memory_ws_scope_idx" ON "kura_memory" ("workspace_id", "scope", "status");
CREATE INDEX IF NOT EXISTS "kura_memory_ws_user_idx" ON "kura_memory" ("workspace_id", "user_id");
CREATE INDEX IF NOT EXISTS "kura_memory_embedding_hnsw" ON "kura_memory" USING hnsw ("embedding" vector_cosine_ops);
