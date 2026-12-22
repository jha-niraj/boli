import 'server-only'
import { tool } from '@repo/ai'
import { KURA_MEMORY_MAX_CHARS, type KuraMemoryKind, type KuraMemoryScope } from '@repo/db/schema'
import { ROUTES } from '@/lib/navigation'
import { canCurateWorkspaceMemory, canUseMemory, cleanMemoryText, getMemory, recallMemory, type MemoryViewer } from './memory'
import type { KuraRecords } from './protocol'
import { isProblem, pickRow, plainly, remember as noteList, showCard, toModelOutput, type ToolContext, type ToolTurnState } from './tool-kit'
import { KURA_TOOL_SPECS } from './tool-specs'

/**
 * Kura memory tools (plan/main/kura/kura-tools.md task 19). THE SAFETY RULE holds: `remember` and `forget_memory` only
 * put a card on screen; the save / forget runs from lib/ai/actions.ts (`memory.save`, `memory.forget`) after a press,
 * re-checking access then. `recall_memory` reads. Memories live in lib/ai/memory.ts.
 *
 * Workspace memory is curated by the owner and members who manage Jawaf: anyone else asking for it gets a plain answer
 * (no card) that the owner can add it, or that Kura can remember it for them alone.
 */

const WAIT = 'Stop here and wait: the person presses the card (or says yes).'
const SETTINGS = { label: 'Open Kura memory', href: ROUTES.settingsKuraMemory }

const scopeLabel = (scope: KuraMemoryScope, ws: string) => (scope === 'user' ? 'Just you, in every chat' : `Everyone in ${ws}`)

export function memoryTools(ctx: ToolContext, state: ToolTurnState) {
    const viewer: MemoryViewer = { userId: ctx.userId, workspace: ctx.workspace }
    const noKura = { problem: `This person has no Kura access in ${ctx.workspace.name}, so nothing can be remembered here.` }

    return {
        remember: tool({
            ...KURA_TOOL_SPECS.remember,
            toModelOutput,
            execute: ({ text, scope, kind }) => plainly(async () => {
                if (!canUseMemory(ctx.workspace)) return noKura
                const words = cleanMemoryText(text ?? '')
                if (words.length < 3) return { problem: 'Nothing to remember was given. Ask what to remember.' }
                const where: KuraMemoryScope = scope === 'workspace' ? 'workspace' : 'user'
                if (where === 'workspace' && !canCurateWorkspaceMemory(ctx.workspace)) {
                    return {
                        problem: `Only the owner of ${ctx.workspace.name} (or someone who manages Jawaf there) can add what Kura remembers for everyone. Tell the person so in one sentence, and offer to remember it for them alone.`,
                        _summary: 'Could not remember for the workspace: owner only',
                    }
                }
                const what: KuraMemoryKind = kind ?? (where === 'user' ? 'preference' : 'fact')
                // A workspace RULE rides in every chat (pinned); a fact is recalled by meaning when it matters.
                const pinned = where === 'workspace' && what === 'rule'
                return {
                    ...showCard(state, {
                        kind: 'confirm',
                        title: 'Remember this?',
                        facts: [
                            { label: 'Remember', value: words },
                            { label: 'For', value: scopeLabel(where, ctx.workspace.name) },
                        ],
                        summary: 'Kura keeps it in every chat. Change or forget it under Settings, Kura memory.',
                        confirmLabel: 'Remember',
                        action: { name: 'memory.save', input: { scope: where, kind: what, text: words, pinned } },
                    }, `A card to remember it is on the screen. ${WAIT}`),
                    _summary: `Offered to remember (${where === 'user' ? 'for them' : 'for the workspace'}): ${words.slice(0, 80)}`,
                }
            }),
        }),

        recall_memory: tool({
            ...KURA_TOOL_SPECS.recall_memory,
            toModelOutput,
            execute: ({ query }) => plainly(async () => {
                if (!canUseMemory(ctx.workspace)) return noKura
                const found = await recallMemory(viewer, query ?? '', 5)
                if (!found.length) {
                    return { memories: [], note: 'Nothing remembered matches. Say so; never make one up.', _summary: `Recalled nothing for "${(query ?? '').slice(0, 60)}"` }
                }
                const records: KuraRecords = noteList(state, {
                    title: 'What Kura remembers',
                    rows: found.map((m) => ({
                        title: m.text.length > 120 ? `${m.text.slice(0, 117)}...` : m.text,
                        sub: m.scope === 'user' ? 'Just you' : m.pinned ? 'Workspace, in every chat' : 'Workspace',
                        ref: { kind: 'memory', id: m.id },
                    })),
                    all: SETTINGS,
                })
                return {
                    memories: found.map((m, i) => ({ n: i + 1, text: m.text, for: m.scope === 'user' ? 'this person' : 'the workspace' })),
                    note: 'Records and tool results win over a memory.',
                    _records: records,
                    _summary: `Recalled ${found.length} ${found.length === 1 ? 'memory' : 'memories'} for "${(query ?? '').slice(0, 60)}"`,
                }
            }),
        }),

        forget_memory: tool({
            ...KURA_TOOL_SPECS.forget_memory,
            toModelOutput,
            execute: ({ row }) => plainly(async () => {
                if (!canUseMemory(ctx.workspace)) return noKura
                const ref = pickRow(ctx, state, ['memory'], row, { noun: 'memories', tool: 'recall_memory' })
                if (isProblem(ref)) return ref
                const m = await getMemory(viewer, ref.id)
                if (!m) return { problem: 'That memory is already gone.' }
                if (m.scope === 'workspace' && !canCurateWorkspaceMemory(ctx.workspace)) {
                    return { problem: `Only the owner of ${ctx.workspace.name} (or someone who manages Jawaf there) can change what Kura remembers for everyone. Say so in one sentence.` }
                }
                return {
                    ...showCard(state, {
                        kind: 'confirm',
                        title: 'Forget this?',
                        facts: [
                            { label: 'Forget', value: m.text.slice(0, KURA_MEMORY_MAX_CHARS) },
                            { label: 'For', value: scopeLabel(m.scope, ctx.workspace.name) },
                        ],
                        summary: 'Kura stops using it in every chat.',
                        confirmLabel: 'Forget',
                        danger: true,
                        action: { name: 'memory.forget', input: { id: m.id } },
                    }, `A card to forget it is on the screen. ${WAIT}`),
                    _summary: `Offered to forget: ${m.text.slice(0, 80)}`,
                }
            }),
        }),
    }
}
