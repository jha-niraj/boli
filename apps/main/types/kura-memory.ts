/**
 * Settings > Kura memory (plan/main/kura/kura-tools.md task 19). Plain values for the browser: the table's own lists live
 * in @repo/db/schema (kura-memory.ts), which browser code never imports. Keep the two in step.
 */

export const MEMORY_KIND_VALUES = ['preference', 'fact', 'rule'] as const
export type MemoryKindValue = typeof MEMORY_KIND_VALUES[number]

export const MEMORY_SCOPE_VALUES = ['user', 'workspace'] as const
export type MemoryScopeValue = typeof MEMORY_SCOPE_VALUES[number]

/** The most characters one memory holds (KURA_MEMORY_MAX_CHARS). */
export const MEMORY_MAX_CHARS = 300

export const MEMORY_KIND_LABELS: Record<MemoryKindValue, { label: string; hint: string }> = {
    preference: { label: 'Preference', hint: 'How Kura should answer, e.g. "reply in Romanized".' },
    fact: { label: 'Fact', hint: 'Something true about the business, e.g. "we have parking for 10 cars".' },
    rule: { label: 'Rule', hint: 'A standing rule, e.g. "never promise a refund".' },
}

export interface KuraMemoryItem {
    id: string
    scope: MemoryScopeValue
    kind: MemoryKindValue
    text: string
    pinned: boolean
    /** ISO. */
    updatedAt: string
}

export interface KuraMemoryData {
    workspaceName: string
    mine: KuraMemoryItem[]
    workspace: KuraMemoryItem[]
    /** Owner or Jawaf manager: may add, edit, pin and forget the workspace's memories. */
    canCurate: boolean
    /** False: no Kura in this workspace (the page says so). */
    hasKura: boolean
}
