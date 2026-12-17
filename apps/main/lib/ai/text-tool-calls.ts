import type { LanguageModelMiddleware } from '@repo/ai'

/**
 * Gemma 4 E4B (boli-chat) sometimes WRITES a tool call as plain text instead of making it: `knowledge(query="fee")`,
 * `conversations{window:<|"|>yesterday<|"|>}` or its own `<|tool_call>call:name{...}<tool_call|>` that llama-server did
 * not pick up. The eval (scripts/kura-tools-eval.mts, 2026-12-17) counted up to a quarter of the misses as this.
 *
 * `textToolCalls(names)` is a model middleware: while a step's text could still be such a call it is held back; if the
 * whole text turns out to be one call to a tool offered in this step, the step ends as that tool call (so the person
 * never sees the raw text and the tool runs as if the model had called it). Anything else is released unchanged. The
 * parser is pure, so the eval scores exactly the same rule.
 */

export interface TextToolCall {
    name: string
    input: Record<string, string | number | boolean>
}

const QUOTE = /<\|"\|>/g

function coerce(raw: string): string | number | boolean {
    const v = raw.trim()
    if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v)
    if (v === 'true' || v === 'false') return v === 'true'
    return v.replace(/^["']|["']$/g, '')
}

/** Splits `a="x, y", b=2` or `a:"x", b:2` on commas outside quotes. */
function splitArgs(body: string): string[] {
    const out: string[] = []
    let cur = ''
    let quote: string | null = null
    for (const ch of body) {
        if (quote) {
            cur += ch
            if (ch === quote) quote = null
            continue
        }
        if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue }
        if (ch === ',') { if (cur.trim()) out.push(cur); cur = ''; continue }
        cur += ch
    }
    if (cur.trim()) out.push(cur)
    return out
}

/** The whole text as one call to a tool in `names`, or null. */
export function parseTextToolCall(text: string, names: readonly string[]): TextToolCall | null {
    let t = text.trim().replace(QUOTE, '"')
    t = t.replace(/^<\|tool_call>\s*/, '').replace(/\s*<tool_call\|>$/, '').replace(/^call:\s*/, '').replace(/^`+|`+$/g, '').trim()
    const m = /^([a-z_]+)\s*([({])([\s\S]*)([)}])$/.exec(t)
    if (!m) return null
    const [, name, open, body, close] = m
    if (!names.includes(name!) || (open === '(' ? ')' : '}') !== close) return null
    const input: TextToolCall['input'] = {}
    const inner = body!.trim()
    if (inner) {
        // A JSON object body: {"query": "fee"}.
        if (open === '{' && inner.startsWith('"')) {
            try {
                const parsed: unknown = JSON.parse(`{${inner}}`)
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    for (const [k, v] of Object.entries(parsed)) {
                        if (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean') input[k] = v
                    }
                    return { name: name!, input }
                }
            } catch { /* fall through to key=value */ }
        }
        for (const part of splitArgs(inner)) {
            const kv = /^\s*"?([a-z_]+)"?\s*[:=]\s*([\s\S]+?)\s*$/.exec(part)
            if (!kv) return null
            input[kv[1]!] = coerce(kv[2]!)
        }
    }
    return { name: name!, input }
}

/** Could this text still grow into a written tool call? (Held back while true.) */
export function couldBeTextToolCall(text: string, names: readonly string[]): boolean {
    const t = text.trimStart().replace(/^`+/, '')
    if (!t) return true
    if ('<|tool_call>'.startsWith(t) || t.startsWith('<|tool_call>') || 'call:'.startsWith(t) || t.startsWith('call:')) return true
    const head = /^[a-z_]*/.exec(t)![0]
    if (head.length === t.length) return names.some((n) => n.startsWith(head))
    return names.includes(head) && /^[a-z_]+\s*[({]/.test(t)
}

type WrapStream = NonNullable<LanguageModelMiddleware['wrapStream']>
type StreamResult = Awaited<ReturnType<WrapStream>>
type Part = StreamResult['stream'] extends ReadableStream<infer P> ? P : never

/** Longest text still treated as a possible written call; past it, the text is released as an answer. */
const MAX_HELD_CHARS = 600

export function textToolCalls(): LanguageModelMiddleware {
    return {
        specificationVersion: 'v4',
        wrapStream: async ({ doStream, params }) => {
            const result = await doStream()
            const offered = (params.tools ?? []).map((t) => t.name)
            if (!offered.length) return result

            let held: Part[] = []
            let text = ''
            let holding = true
            let sawToolCall = false

            const stream = result.stream.pipeThrough(new TransformStream<Part, Part>({
                transform(part, controller) {
                    if (part.type === 'tool-call' || part.type === 'tool-input-start') sawToolCall = true
                    const isText = part.type === 'text-start' || part.type === 'text-delta' || part.type === 'text-end'
                    if (!holding || !isText) {
                        // A finish while text is held is decided below; any other part passes (reasoning, metadata).
                        if (holding && part.type === 'finish') {
                            const call = sawToolCall ? null : parseTextToolCall(text, offered)
                            if (call) {
                                controller.enqueue({ type: 'tool-call', toolCallId: `textcall-${crypto.randomUUID()}`, toolName: call.name, input: JSON.stringify(call.input) } as Part)
                                controller.enqueue({ ...part, finishReason: { unified: 'tool-calls', raw: part.finishReason.raw } } as Part)
                                held = []
                                return
                            }
                            for (const h of held) controller.enqueue(h)
                            held = []
                            holding = false
                        }
                        controller.enqueue(part)
                        return
                    }
                    held.push(part)
                    if (part.type === 'text-delta') text += part.delta
                    if (text.length > MAX_HELD_CHARS || !couldBeTextToolCall(text, offered)) {
                        for (const h of held) controller.enqueue(h)
                        held = []
                        holding = false
                    }
                },
                flush(controller) {
                    for (const h of held) controller.enqueue(h)
                },
            }))
            return { ...result, stream }
        },
    }
}
