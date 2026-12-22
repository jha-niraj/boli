import 'server-only'
import { getBoliChatModel, boliProviderOptions, isStepCount, streamText, wrapLanguageModel, type ModelMessage } from '@repo/ai'
import { textToolCalls } from './text-tool-calls'
import type { KuraSettings } from '@repo/boli'
import { classifyModelError } from './errors'
import { asCard, asRecords, asSources, MAX_RECORD_ROWS } from './parts'
import { publicCard, type KuraErrorCode, type KuraFrame, type KuraPart, type KuraRecords } from './protocol'
import { KURA_TOOL_LABELS, KURA_TOOL_ORDER, type KuraToolName, type KuraTools } from './tools'
import { kuraToolsFor } from './tool-specs'
import type { KuraIntent } from './intent'
import { NoteFilter, stepSummary, stripNotes } from './summary'

/**
 * One Kura turn on `boli-chat` (llama-server, `--jinja`): the tool loop, streamed as Kura frames. Ported from Relay's
 * `runChatTurn` (packages/ai/src/agent.ts in both repos), kept in this app because Kura has its own frames and charges
 * with its own meter (`chargeInference` in the route), not the shared usage sink.
 *
 * - Prompt order is fixed for llama-server's prompt cache: tools -> frozen system text -> history -> this message ->
 *   the per-turn context (a late system message). Nothing per request goes before the history.
 * - Steps are capped (`maxSteps`); a card ends the turn (`cardShown`); a tool that THROWS (or reports `_outage`) is
 *   dropped for the rest of the turn after its first failure (`prepareStep` -> `activeTools`).
 * - Web sources a tool returned (`_sources`) are listed once under the reply when the turn ends.
 * - Dev only: one `[kura] step` line per request with input / cached / output tokens - cached must be > 0 from the
 *   second request on (llama-server reports `cache_n` as cached prompt tokens).
 */

/** The highest temperature used while a bot is chosen (plan/main/kura/kura-tools.md task 7). */
export const KURA_DATA_TEMPERATURE = 0.2

/** boli-chat with the written-tool-call rescue (text-tool-calls.ts). */
function kuraModel() {
    const base = getBoliChatModel()
    return typeof base === 'string' ? base : wrapLanguageModel({ model: base, middleware: textToolCalls() })
}

export interface KuraTurnOptions {
    settings: KuraSettings
    /** Frozen text: the tool rules, then the person's own system prompt (stable per conversation). */
    instructions: string
    messages: ModelMessage[]
    tools: KuraTools
    maxSteps: number
    /** A bot is chosen in the chip: the turn is about the business's data, so sampling is kept steady (below). */
    botChosen: boolean
    /** A bot is in play right now: chosen by the chip, or picked by choose_bot during this turn (tool-specs.ts kuraToolsFor). */
    botActive: () => boolean
    /** The reply's language and script, repeated after tool results (browser pass 2026-12-17: an English tool result
     * read last pulled Romanized questions into Devanagari or English). */
    replyLine?: string
    /** True once a tool put a card on screen this turn. */
    cardShown: () => boolean
    /** What the typed words ask for (lib/ai/intent.ts): `act` / `remember` make the FIRST step call a tool. */
    intent?: KuraIntent
    abortSignal: AbortSignal
}

export interface KuraTurnResult {
    /** The view parts; a card keeps its stored action here (the route strips it before it reaches the browser). */
    parts: KuraPart[]
    text: string
    /** The provider-shaped assistant + tool messages, stored so the next turn replays them byte for byte. */
    responseMessages: ModelMessage[]
    usage: { input: number; output: number; reasoning: number } | null
    firstTokenAt: number | null
    error: { code: KuraErrorCode; message: string } | null
    aborted: boolean
    /** One line per tool step for the chat's running summary (lib/ai/summary.ts `stepSummary`). */
    steps: string[]
    /** The model's hidden `<kura-note>` (cut from the text, never shown or stored in the message), or ''. */
    note: string
}

const isDev = process.env.NODE_ENV !== 'production'
type Json = Record<string, unknown>
const isObj = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v)
const isToolName = (v: string): v is KuraToolName => (KURA_TOOL_ORDER as readonly string[]).includes(v)
const siteOf = (url: string): string => {
    try { return new URL(url).hostname.replace(/^www\./, '') } catch { return url }
}
const labelOf = (name: string): string => (isToolName(name) ? KURA_TOOL_LABELS[name] : 'Looked something up')

export async function runKuraTurn(opts: KuraTurnOptions, emit: (frame: KuraFrame) => void): Promise<KuraTurnResult> {
    const parts: KuraPart[] = []
    const outages = new Set<KuraToolName>()
    let usage: KuraTurnResult['usage'] = null
    let error: KuraTurnResult['error'] = null
    let aborted = false
    let firstTokenAt: number | null = null
    let responseMessages: ModelMessage[] = []
    let stepCount = 0
    // Web pages the answer used: listed ONCE, under the reply, when the turn ends (live and after a refresh alike).
    const sources = new Map<string, { title: string; url: string }>()
    // The running summary's material (task 17): a line per tool step, and the hidden note cut out of the text as it streams.
    const steps: string[] = []
    const notes = new NoteFilter()

    const pushText = (d: string) => {
        const last = parts[parts.length - 1]
        if (last?.type === 'text') last.text += d
        else parts.push({ type: 'text', text: d })
    }
    // The turn's thinking: one `thought` part kept FIRST, whatever order the blocks arrive in (they can come before each
    // step). Its time is the sum of the blocks.
    let thinkingSince: number | null = null
    const thought = (): Extract<KuraPart, { type: 'thought' }> => {
        const first = parts[0]
        if (first?.type === 'thought') return first
        const t: Extract<KuraPart, { type: 'thought' }> = { type: 'thought', text: '', ms: 0 }
        parts.unshift(t)
        return t
    }
    const toolDone = (id: string, name: string, ok: boolean) => {
        const label = labelOf(name)
        parts.push({ type: 'tool', id, name, label, ok })
        emit({ t: 'tool', id, name, label, state: ok ? 'done' : 'error' })
    }
    const drop = (name: string) => { if (isToolName(name)) outages.add(name) }
    // "Remember ..." offers only the remember tool on the first step (when it is available this turn).
    const firstStepTools = (stepNumber: number, tools: KuraToolName[]): KuraToolName[] =>
        stepNumber === 0 && opts.intent === 'remember' && tools.includes('remember') ? ['remember'] : tools

    try {
        const result = streamText({
            model: kuraModel(),
            instructions: { role: 'system', content: opts.instructions },
            allowSystemInMessages: true,
            messages: opts.messages,
            tools: opts.tools,
            toolOrder: KURA_TOOL_ORDER,
            activeTools: [...kuraToolsFor(opts.botChosen)],
            stopWhen: [isStepCount(opts.maxSteps), () => opts.cardShown()],
            prepareStep: ({ stepNumber, messages }) => ({
                activeTools: firstStepTools(stepNumber, kuraToolsFor(opts.botActive()).filter((t) => !outages.has(t))),
                // The words clearly ask for data or a change: the first step must call a tool (task 21, intent.ts).
                ...(stepNumber === 0 && opts.intent && opts.intent !== 'free' ? { toolChoice: 'required' as const } : {}),
                // After a tool ran, the reply's script goes last, after the tool results (appended: the cached prefix stays).
                ...(stepNumber > 0 && opts.replyLine ? { messages: [...messages, { role: 'system' as const, content: opts.replyLine }] } : {}),
            }),
            // With a bot chosen, a low temperature keeps tool choice steady: the eval (scripts/kura-tools-eval.mts,
            // 2026-12-17) went from answering 1 in 36 data questions with an invented number at 0.7 to none at 0.2.
            temperature: opts.botChosen ? Math.min(opts.settings.temperature, KURA_DATA_TEMPERATURE) : opts.settings.temperature,
            topP: opts.settings.topP,
            maxOutputTokens: opts.settings.maxTokens,
            // top_k and think travel as llama-server options; thinking is the conversation's setting on every turn.
            providerOptions: boliProviderOptions(opts.settings),
            maxRetries: 1,
            abortSignal: opts.abortSignal,
        })

        for await (const part of result.fullStream) {
            switch (part.type) {
                case 'text-delta': {
                    const shown = part.text ? notes.push(part.text) : ''
                    if (part.text) firstTokenAt ??= Date.now()
                    if (shown) {
                        pushText(shown)
                        emit({ t: 'text', d: shown })
                    }
                    break
                }
                case 'reasoning-start':
                    thinkingSince = Date.now()
                    thought()
                    break
                case 'reasoning-delta':
                    if (part.text) {
                        firstTokenAt ??= Date.now()
                        thought().text += part.text
                        emit({ t: 'reasoning', d: part.text })
                    }
                    break
                case 'reasoning-end': {
                    const ms = thinkingSince !== null ? Date.now() - thinkingSince : 0
                    thinkingSince = null
                    const t = thought()
                    t.ms = (t.ms ?? 0) + ms
                    // Blocks are separated by a blank line, so two thoughts never run together.
                    if (t.text && !t.text.endsWith('\n\n')) { t.text += '\n\n'; emit({ t: 'reasoning', d: '\n\n' }) }
                    emit({ t: 'reasoning-end', ms })
                    break
                }
                case 'tool-call':
                    firstTokenAt ??= Date.now()
                    emit({ t: 'tool', id: part.toolCallId, name: part.toolName, label: labelOf(part.toolName), state: 'call' })
                    break
                case 'tool-result': {
                    const out: unknown = part.output
                    const outage = isObj(out) && typeof out._outage === 'string' ? out._outage : null
                    toolDone(part.toolCallId, part.toolName, !outage)
                    if (outage) {
                        drop(part.toolName)
                        parts.push({ type: 'notice', text: outage })
                        emit({ t: 'notice', text: outage })
                    }
                    const line = stepSummary(out)
                    if (line) steps.push(line)
                    if (isObj(out)) {
                        const records = asRecords(out._records)
                        if (records) { parts.push({ type: 'records', records }); emit({ t: 'records', records }) }
                        for (const s of asSources(out._sources)) if (!sources.has(s.url)) sources.set(s.url, s)
                        const card = asCard(out._card, part.toolCallId)
                        if (card) { parts.push({ type: 'card', card, state: 'open' }); emit({ t: 'card', card: publicCard(card) }) }
                    }
                    break
                }
                case 'tool-error':
                    // A tool that threw counts as an outage: it is gone for the rest of the turn.
                    drop(part.toolName)
                    toolDone(part.toolCallId, part.toolName, false)
                    console.error(`[kura] tool ${part.toolName} failed`, part.error instanceof Error ? part.error.message : part.error)
                    break
                case 'finish-step':
                    stepCount += 1
                    if (isDev) {
                        console.info(`[kura] step ${stepCount}`, {
                            input: part.usage.inputTokens ?? 0,
                            cached: part.usage.inputTokenDetails.cacheReadTokens ?? 0,
                            output: part.usage.outputTokens ?? 0,
                            finish: part.finishReason,
                        })
                    }
                    break
                case 'finish':
                    usage = {
                        input: part.totalUsage.inputTokens ?? 0,
                        output: part.totalUsage.outputTokens ?? 0,
                        reasoning: part.totalUsage.outputTokenDetails.reasoningTokens ?? 0,
                    }
                    break
                case 'error':
                    error = classifyModelError(part.error)
                    console.error('[kura] stream error', part.error instanceof Error ? part.error.message : part.error)
                    break
                case 'abort':
                    aborted = true
                    break
                default:
                    break
            }
        }
        if (!error && !aborted) {
            try {
                // Stored without the hidden note, so a replayed reply never carries one.
                responseMessages = stripNotes([...(await result.responseMessages)])
            } catch (err) {
                console.error('[kura] could not read the response messages', err instanceof Error ? err.message : err)
            }
        }
    } catch (err) {
        if (opts.abortSignal.aborted) aborted = true
        else {
            error = classifyModelError(err)
            console.error('[kura] turn failed', err instanceof Error ? err.message : err)
        }
    }

    // Text held back while it might have been the start of a note is released now.
    const tail = notes.end()
    if (tail) {
        pushText(tail)
        emit({ t: 'text', d: tail })
    }
    const lastPart = parts[parts.length - 1]
    if (notes.note && lastPart?.type === 'text') {
        lastPart.text = lastPart.text.trimEnd()
        if (!lastPart.text) parts.pop()
    }

    if (sources.size && !aborted) {
        const records: KuraRecords = {
            title: sources.size === 1 ? 'Source' : 'Sources',
            rows: [...sources.values()].slice(0, MAX_RECORD_ROWS).map((s) => ({ title: s.title, sub: siteOf(s.url), url: s.url })),
        }
        parts.push({ type: 'records', records })
        emit({ t: 'records', records })
    }

    if (parts[0]?.type === 'thought') {
        parts[0].text = parts[0].text.trim()
        if (!parts[0].text) parts.shift()
    }
    const text = parts.flatMap((p) => (p.type === 'text' ? [p.text] : [])).join('')
    return { parts, text, responseMessages, usage, firstTokenAt, error, aborted, steps, note: notes.note }
}
