// Kura memory (plan/main/kura/kura-tools.md task 19): what a person or a workspace asked Kura to remember. Two scopes in
// one table: 'user' = one person's preferences (theirs alone, `user_id` set, used in all their chats in that workspace),
// 'workspace' = shared rules and facts (`user_id` null; owners and Jawaf managers curate them, members read them).
// Saved only through a "Remember this?" card or Settings > Kura memory, never by the model. Every row carries
// `workspace_id` and every query filters by it (and by `user_id` for user scope).
//
// `embedding` is BGE-M3 (1024, cosine, L2-normalised by @repo/jawaf/embed), filled after the save; null = not embedded
// yet (recall falls back to a text match). Forgetting sets `status` = 'forgotten' (Settings shows nothing forgotten).
//
// Additive SQL: packages/db/scripts/kura-memory.sql.
import { boolean, index, pgTable, text, timestamp, vector } from 'drizzle-orm/pg-core'
import { user } from './core'
import { workspace } from './workspace'

export const KURA_MEMORY_SCOPES = ['user', 'workspace'] as const
export type KuraMemoryScope = (typeof KURA_MEMORY_SCOPES)[number]

export const KURA_MEMORY_KINDS = ['preference', 'fact', 'rule'] as const
export type KuraMemoryKind = (typeof KURA_MEMORY_KINDS)[number]

export const KURA_MEMORY_STATUSES = ['active', 'forgotten'] as const
export type KuraMemoryStatus = (typeof KURA_MEMORY_STATUSES)[number]

/** The most characters one memory holds (the card, the settings form and the save all cut here). */
export const KURA_MEMORY_MAX_CHARS = 300

export const kuraMemory = pgTable(
    'kura_memory',
    {
        id: text('id').primaryKey().$defaultFn(() => crypto.randomUUID()),
        workspaceId: text('workspace_id').notNull().references(() => workspace.id, { onDelete: 'cascade' }),
        scope: text('scope').$type<KuraMemoryScope>().notNull(),
        /** Set for scope 'user' (whose preference it is); null for scope 'workspace'. */
        userId: text('user_id').references(() => user.id, { onDelete: 'cascade' }),
        kind: text('kind').$type<KuraMemoryKind>().notNull().default('fact'),
        text: text('text').notNull(),
        /** Workspace scope: sent in every chat's context (unpinned ones are recalled by meaning). */
        pinned: boolean('pinned').notNull().default(false),
        embedding: vector('embedding', { dimensions: 1024 }),
        status: text('status').$type<KuraMemoryStatus>().notNull().default('active'),
        createdBy: text('created_by').references(() => user.id, { onDelete: 'set null' }),
        createdAt: timestamp('created_at').notNull().defaultNow(),
        updatedAt: timestamp('updated_at').notNull().defaultNow(),
    },
    (t) => [
        index('kura_memory_ws_scope_idx').on(t.workspaceId, t.scope, t.status),
        index('kura_memory_ws_user_idx').on(t.workspaceId, t.userId),
        index('kura_memory_embedding_hnsw').using('hnsw', t.embedding.op('vector_cosine_ops')),
    ],
)
