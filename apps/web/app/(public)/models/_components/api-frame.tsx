import { API_PATHS, BOLI_CHAT, costMicro, MICRO_PER_CREDIT } from "@repo/boli"
import { cn } from "@repo/ui/lib/utils"

/*
 * boli-chat as a MODEL, not as Kura (owner review, 2026-12-10: /models/boli-chat must not repeat /kura): one API call
 * and what comes back - the request on top, the response below with the model's name, the answer in the script it was
 * asked in, the token counts and what the call cost at today's price. A drawing (role="img"), illustrative tokens; the
 * price is worked out from @repo/boli, so it never drifts.
 */

const Q = "mero exam sakiyo, aba k garne?"
const A = "Badhai cha! Aaja ek din aaram gara. Result aauna aghi naya kura sikna suru garna sakchau."
const TOKENS = { prompt: 112, completion: 38 } as const

/** One JSON line: key in ink, value in the sky, punctuation muted. */
function Line({ k, v, indent = 1, last = false }: { k: string; v: string; indent?: number; last?: boolean }) {
    return (
        <span className="block truncate" style={{ paddingLeft: `${indent * 1.25}rem` }}>
            <span className="text-boli-ink">&quot;{k}&quot;</span>
            <span className="text-boli-muted">: </span>
            <span className="text-boli-sky-ink">{v}</span>
            {last ? null : <span className="text-boli-muted">,</span>}
        </span>
    )
}

export function ApiFrame({ className }: { className?: string }) {
    const micro = costMicro(BOLI_CHAT, TOKENS.prompt, TOKENS.completion)
    const rupees = (micro / MICRO_PER_CREDIT).toFixed(6)
    return (
        <div
            role="img"
            aria-label={`A request to ${BOLI_CHAT.id} in Romanized Nepali and its response: the answer in the same script, ${TOKENS.prompt} input and ${TOKENS.completion} output tokens, Rs ${rupees}`}
            className={cn("w-full min-w-0 overflow-hidden rounded-[22px] border border-boli-ink/10 bg-white font-mono text-[12.5px] leading-6 shadow-[0_30px_60px_-30px_rgba(20,40,70,0.4)]", className)}
        >
            <div aria-hidden className="flex min-w-0 items-center justify-between gap-3 border-b border-boli-line px-5 py-3">
                <span className="min-w-0 truncate text-boli-ink">
                    <span className="text-boli-sky-ink">POST</span> {API_PATHS.chatCompletions}
                </span>
                <span className="shrink-0 rounded-full bg-boli-ground px-2.5 py-0.5 font-sans text-xs text-boli-muted ring-1 ring-boli-line">Request</span>
            </div>
            <div aria-hidden className="min-w-0 bg-boli-ground/60 px-5 py-4 text-boli-text">
                <span className="block text-boli-muted">{"{"}</span>
                <Line k="model" v={`"${BOLI_CHAT.id}"`} />
                <Line k="messages" v={`[{ "role": "user", "content": "${Q}" }]`} last />
                <span className="block text-boli-muted">{"}"}</span>
            </div>
            <div aria-hidden className="flex min-w-0 items-center justify-between gap-3 border-y border-boli-line px-5 py-3">
                <span className="inline-flex min-w-0 items-center gap-2 truncate text-boli-ink">
                    <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                    200 OK
                </span>
                <span className="shrink-0 rounded-full bg-boli-ground px-2.5 py-0.5 font-sans text-xs text-boli-muted ring-1 ring-boli-line">Response</span>
            </div>
            <div aria-hidden className="min-w-0 px-5 py-4 text-boli-text">
                <span className="block text-boli-muted">{"{"}</span>
                <Line k="model" v={`"${BOLI_CHAT.id}"`} />
                <span className="block truncate pl-5">
                    <span className="text-boli-ink">&quot;choices&quot;</span>
                    <span className="text-boli-muted">: [{"{"} &quot;message&quot;: {"{"} &quot;content&quot;:</span>
                </span>
                {/* The answer itself, in sans and wrapped, so it reads as language rather than code. */}
                <span className="my-2 ml-10 block rounded-xl bg-boli-ground px-3.5 py-2.5 font-sans text-sm leading-6 text-boli-ink ring-1 ring-boli-line">{A}</span>
                <span className="block pl-5 text-boli-muted">{"} }],"}</span>
                <span className="block truncate pl-5">
                    <span className="text-boli-ink">&quot;usage&quot;</span>
                    <span className="text-boli-muted">: {"{"} </span>
                    <span className="text-boli-ink">&quot;prompt_tokens&quot;</span>
                    <span className="text-boli-muted">: </span>
                    <span className="text-boli-sky-ink">{TOKENS.prompt}</span>
                    <span className="text-boli-muted">, </span>
                    <span className="text-boli-ink">&quot;completion_tokens&quot;</span>
                    <span className="text-boli-muted">: </span>
                    <span className="text-boli-sky-ink">{TOKENS.completion}</span>
                    <span className="text-boli-muted">{" }"}</span>
                </span>
                <span className="block text-boli-muted">{"}"}</span>
            </div>
            <div aria-hidden className="flex min-w-0 items-center justify-between gap-3 border-t border-boli-line bg-boli-sky-wash px-5 py-3 font-sans text-sm">
                <span className="truncate text-boli-text">
                    This call cost <span className="tabular-nums text-boli-ink">Rs {rupees}</span>
                </span>
                <span className="shrink-0 text-xs text-boli-muted">
                    Rs {BOLI_CHAT.pricePerMillion.input} in / Rs {BOLI_CHAT.pricePerMillion.output} out per 1M
                </span>
            </div>
        </div>
    )
}
