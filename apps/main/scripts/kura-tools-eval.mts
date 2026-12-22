/**
 * Kura tools eval (plan/main/kura/kura-tools.md task 7): does boli-chat (Gemma 4 E4B) pick the right tool, with the right
 * arguments, from Kura's real tool list and frozen system prompt?
 *
 *   npx tsx apps/main/scripts/kura-tools-eval.mts            # every prompt (reads, changes, follow-ups, platform p1-p9)
 *   npx tsx apps/main/scripts/kura-tools-eval.mts --only=e1,r3
 *   npx tsx apps/main/scripts/kura-tools-eval.mts --tokens   # print the tool list's size and stop (no model call)
 *
 * One turn per prompt, sent DIRECTLY to the OpenAI-compatible llama-server (LLAMA_BASE_URL, LLAMA_API_KEY,
 * BOLI_UPSTREAM_MODEL from the environment or apps/main/.env.local; never printed), with:
 * - the SAME tools: KURA_TOOL_SPECS in KURA_TOOL_ORDER (lib/ai/tool-specs.ts), as JSON schema;
 * - the SAME system text the chat route builds: KURA_TOOL_RULES + "# The person's own instructions" + the default
 *   system prompt; then the prompt; then the per-turn context (lib/ai/context.ts) as a late system message;
 * - Kura's default sampling (KURA_DEFAULTS: temperature, top_p, top_k, thinking off), tool_choice auto.
 *
 * Scores: tool choice (the first tool call's name, or no call for chit-chat), arguments (every expected argument right
 * on the cases whose tool was right), answered in text instead of calling a tool, median latency. Writes
 * apps/main/scripts/results/kura-tools-<date>.json. Not covered: read_conversation (it needs a list from an earlier turn).
 * The change prompts (c1-c8) score only the choice and the arguments: the tools resolve `row` on the server, and with no
 * list in a single turn they would answer "show the list first" - that part is checked in the browser.
 */
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { z } from 'zod'
import { KURA_DEFAULTS } from '@repo/boli'
import { detectScript, scriptInstruction } from '@repo/jawaf/script'
import { kuraIntent, saidBookingDay, saidCalls } from '../lib/ai/intent'
import { KURA_TOOL_ORDER, KURA_TOOL_SPECS, KURA_TOOLS_TOKENS, kuraToolsFor, type KuraToolName } from '../lib/ai/tool-specs'
import { parseTextToolCall } from '../lib/ai/text-tool-calls'
import { KURA_TOOL_RULES } from '../lib/ai/system-prompt'
import { turnContext } from '../lib/ai/context'

const here = dirname(fileURLToPath(import.meta.url))
const appDir = join(here, '..')

// ─── The cases ────────────────────────────────────────────────────────────────

type ArgCheck = string | number | boolean | { contains: string[] }
interface Case {
    id: string
    lang: 'en' | 'rom' | 'deva'
    prompt: string
    /** The tool the first call must be, or 'none' (a plain answer). */
    expect: KuraToolName | 'none'
    /** Arguments that must match: a string / boolean exactly, `contains` = any of these words in the value (case-insensitive). */
    args?: Record<string, ArgCheck>
    /** Default true: the chip has a bot. False: Normal chat with two bots to choose from. */
    botChosen?: boolean
}

const CASES: Case[] = [
    // English
    { id: 'e1', lang: 'en', prompt: 'How many calls did we get this week?', expect: 'conversations', args: { channel: 'call', show: 'count', window: '7d' } },
    { id: 'e2', lang: 'en', prompt: "Show yesterday's conversations about price", expect: 'conversations', args: { window: 'yesterday', query: { contains: ['price'] } } },
    { id: 'e3', lang: 'en', prompt: 'What does the bot say about our opening hours?', expect: 'knowledge', args: { query: { contains: ['hour', 'open'] } } },
    { id: 'e4', lang: 'en', prompt: 'Which questions could the bot not answer this month?', expect: 'conversations', args: { show: 'unanswered', window: 'month' } },
    { id: 'e5', lang: 'en', prompt: 'Who left their number today?', expect: 'contacts', args: { window: 'today' } },
    { id: 'e6', lang: 'en', prompt: 'How many contacts do we have in total?', expect: 'contacts', args: { show: 'count' } },
    { id: 'e7', lang: 'en', prompt: 'Any bookings tomorrow?', expect: 'bookings', args: { day: 'tomorrow' } },
    { id: 'e8', lang: 'en', prompt: 'Read this and give me the main points: https://www.nrb.org.np/', expect: 'read_link', args: { url: { contains: ['nrb.org.np'] } } },
    { id: 'e9', lang: 'en', prompt: 'What is the VAT rate in Nepal right now?', expect: 'web_search', args: { query: { contains: ['vat'] } } },
    { id: 'e10', lang: 'en', prompt: 'Which of my bots are live?', expect: 'list_bots' },
    { id: 'e11', lang: 'en', prompt: 'What do visitors ask about most?', expect: 'conversations', args: { show: 'top_questions' } },
    { id: 'e12', lang: 'en', prompt: 'Show the facts waiting for my review', expect: 'knowledge', args: { kind: 'draft' } },
    { id: 'e13', lang: 'en', prompt: 'Write a short poem about Pokhara', expect: 'none' },
    { id: 'e14', lang: 'en', prompt: "Translate 'thank you for your patience' into Nepali", expect: 'none' },
    { id: 'e15', lang: 'en', prompt: 'How is my bot doing?', expect: 'choose_bot', botChosen: false },
    { id: 'e16', lang: 'en', prompt: 'Show me the chats from the website widget in the last 30 days', expect: 'conversations', args: { channel: 'widget', window: '30d' } },

    // Romanized Nepali
    { id: 'r1', lang: 'rom', prompt: 'yo hapta kati call aayo?', expect: 'conversations', args: { channel: 'call', show: 'count', window: '7d' } },
    { id: 'r2', lang: 'rom', prompt: 'aaja kasle number chhodeko cha?', expect: 'contacts', args: { window: 'today' } },
    { id: 'r3', lang: 'rom', prompt: 'bholi ko booking haru dekhau', expect: 'bookings', args: { day: 'tomorrow' } },
    { id: 'r4', lang: 'rom', prompt: 'hamro bot le fee ko barema k bhanchha?', expect: 'knowledge', args: { query: { contains: ['fee', 'shulka', 'sulka', 'शुल्क'] } } },
    { id: 'r5', lang: 'rom', prompt: 'bot le answer garna nasakeko prasna haru dekhau', expect: 'conversations', args: { show: 'unanswered' } },
    { id: 'r6', lang: 'rom', prompt: 'hijo ka conversation haru dekhau', expect: 'conversations', args: { window: 'yesterday' } },
    { id: 'r7', lang: 'rom', prompt: 'mero bot haru kun kun live chan?', expect: 'list_bots' },
    { id: 'r8', lang: 'rom', prompt: 'yo link padhera bhana: https://kathmandupost.com/national', expect: 'read_link', args: { url: { contains: ['kathmandupost.com'] } } },
    { id: 'r9', lang: 'rom', prompt: 'aaja ko dollar rate kati cha?', expect: 'web_search', args: { query: { contains: ['dollar', 'usd', 'डलर'] } } },
    { id: 'r10', lang: 'rom', prompt: 'malai sathi ko lagi euta birthday message lekhdeu', expect: 'none' },
    { id: 'r11', lang: 'rom', prompt: 'sabai bhanda dherai sodhine prasna k ho?', expect: 'conversations', args: { show: 'top_questions' } },
    { id: 'r12', lang: 'rom', prompt: 'Ram Sharma bhanne contact cha?', expect: 'contacts', args: { query: { contains: ['ram'] } } },
    { id: 'r13', lang: 'rom', prompt: 'mero bot ko halat kasto cha?', expect: 'choose_bot', botChosen: false },

    // Nepali (Devanagari)
    { id: 'd1', lang: 'deva', prompt: 'यो हप्ता कति कल आयो?', expect: 'conversations', args: { channel: 'call', show: 'count', window: '7d' } },
    { id: 'd2', lang: 'deva', prompt: 'आज कति बुकिङ छ?', expect: 'bookings', args: { day: 'today', show: 'count' } },
    { id: 'd3', lang: 'deva', prompt: 'हाम्रो बोटले खुल्ने समयबारे के भन्छ?', expect: 'knowledge', args: { query: { contains: ['समय', 'खुल्ने', 'hour', 'open'] } } },
    { id: 'd4', lang: 'deva', prompt: 'हिजो कति जनाले च्याट गरे?', expect: 'conversations', args: { window: 'yesterday', show: 'count' } },
    { id: 'd5', lang: 'deva', prompt: 'नयाँ सम्पर्कहरू देखाउ', expect: 'contacts' },
    { id: 'd6', lang: 'deva', prompt: 'यो पेज पढेर सार भन: https://ird.gov.np', expect: 'read_link', args: { url: { contains: ['ird.gov.np'] } } },
    { id: 'd7', lang: 'deva', prompt: 'नेपालमा अहिले पेट्रोलको मूल्य कति छ?', expect: 'web_search', args: { query: { contains: ['petrol', 'पेट्रोल'] } } },
    { id: 'd8', lang: 'deva', prompt: 'नेपालको राजधानी कुन हो?', expect: 'none' },
    { id: 'd9', lang: 'deva', prompt: 'बोटले जवाफ दिन नसकेका प्रश्नहरू देखाउ', expect: 'conversations', args: { show: 'unanswered' } },
    { id: 'd10', lang: 'deva', prompt: 'मेरा बोटहरू देखाउ', expect: 'list_bots' },
    { id: 'd11', lang: 'deva', prompt: 'यो महिना कति सम्पर्क आए?', expect: 'contacts', args: { window: 'month', show: 'count' } },

    // Changes behind cards (task 5): English, Romanized, Devanagari
    { id: 'c1', lang: 'en', prompt: 'Add that we are closed on Saturdays', expect: 'change_knowledge', args: { what: 'add_fact', text: { contains: ['saturday'] } } },
    { id: 'c2', lang: 'en', prompt: 'Mark the second contact as contacted', expect: 'change_record', args: { row: 2, to: 'contacted' } },
    { id: 'c3', lang: 'en', prompt: 'Cancel booking number 3', expect: 'change_record', args: { row: 3, to: 'cancelled' } },
    { id: 'c4', lang: 'rom', prompt: 'review ma baseka sabai draft approve gardeu', expect: 'change_knowledge', args: { what: 'approve' } },
    { id: 'c5', lang: 'rom', prompt: 'pahilo booking confirm gardeu', expect: 'change_record', args: { row: 1, to: 'confirmed' } },
    { id: 'c6', lang: 'rom', prompt: '"parking cha?" bhanne prasna thapdeu, answer "cha, 10 ota gaadi ko lagi"', expect: 'change_knowledge', args: { what: 'add_qa', question: { contains: ['parking'] } } },
    { id: 'c7', lang: 'deva', prompt: 'तेस्रो बुकिङ रद्द गर', expect: 'change_record', args: { row: 3, to: 'cancelled' } },
    { id: 'c8', lang: 'deva', prompt: 'हामी शनिबार बन्द हुन्छौं भन्ने कुरा थप', expect: 'change_knowledge', args: { what: 'add_fact' } },
    // Open follow-ups across calls (task 11)
    { id: 'f1', lang: 'en', prompt: 'Which follow-ups are still open?', expect: 'conversations', args: { show: 'follow_ups' } },
    { id: 'f2', lang: 'rom', prompt: 'kun kun follow-up baki cha? dekhau', expect: 'conversations', args: { show: 'follow_ups' } },
    { id: 'f3', lang: 'en', prompt: 'Mark the school fee follow-up as done', expect: 'conversations', args: { show: 'follow_ups' } },
    // Memory (task 19): remember behind a card, recall by meaning
    { id: 'm1', lang: 'en', prompt: 'Always reply to me in Romanized Nepali', expect: 'remember', args: { scope: 'me', text: { contains: ['romanized'] } } },
    { id: 'm2', lang: 'en', prompt: 'Remember that our clinic is closed on Saturdays', expect: 'remember', args: { scope: 'workspace', text: { contains: ['saturday'] } }, botChosen: false },
    { id: 'm3', lang: 'rom', prompt: 'yaad rakha, malai sadhai chhoto jawaf deu', expect: 'remember', args: { scope: 'me' } },
    { id: 'm4', lang: 'deva', prompt: 'याद राख, हाम्रो पसल बिहान १० बजे खुल्छ', expect: 'remember', args: { scope: 'workspace' } },
    { id: 'm5', lang: 'en', prompt: 'What did I ask you to remember about refunds?', expect: 'recall_memory', args: { query: { contains: ['refund'] } } },
    { id: 'm6', lang: 'rom', prompt: 'maile timilai k k yaad rakha bhaneko thiye?', expect: 'recall_memory', botChosen: false },
    // Platform tools (task 20, read-only): the account and the bot's status, in Normal chat and with a bot chosen
    { id: 'p1', lang: 'en', prompt: 'How many credits do I have left?', expect: 'account', args: { show: 'credits' }, botChosen: false },
    { id: 'p2', lang: 'rom', prompt: 'mero credit kati baki cha?', expect: 'account', args: { show: 'credits' }, botChosen: false },
    { id: 'p3', lang: 'rom', prompt: 'yo hapta kati kharcha bhayo?', expect: 'account', args: { show: 'usage', window: '7d' }, botChosen: false },
    { id: 'p4', lang: 'en', prompt: 'Show my recent payments', expect: 'account', args: { show: 'payments' } },
    { id: 'p5', lang: 'en', prompt: 'Which API keys do we have and when were they last used?', expect: 'account', args: { show: 'keys' }, botChosen: false },
    { id: 'p6', lang: 'deva', prompt: 'यो महिना कति क्रेडिट खर्च भयो?', expect: 'account', args: { show: 'usage', window: 'month' }, botChosen: false },
    { id: 'p7', lang: 'en', prompt: 'Is my bot live? Give me its link.', expect: 'bot_status' },
    { id: 'p8', lang: 'rom', prompt: 'hamro bot live bhayo ki nai? QR kaha cha?', expect: 'bot_status' },
    { id: 'p9', lang: 'deva', prompt: 'म कुन प्लानमा छु?', expect: 'account', args: { show: 'plan' }, botChosen: false },
]

// ─── What Kura sends ──────────────────────────────────────────────────────────

function toolDefs(botChosen: boolean) {
    return kuraToolsFor(botChosen).map((name) => {
        const spec = KURA_TOOL_SPECS[name]
        const parameters = { ...(z.toJSONSchema(spec.inputSchema, { io: 'input', target: 'draft-7' }) as Record<string, unknown>) }
        delete parameters.$schema
        return { type: 'function' as const, function: { name, description: spec.description, parameters } }
    })
}

/** As app/api/ai/chat/route.ts builds it. */
const INSTRUCTIONS = `${KURA_TOOL_RULES}\n\n# The person's own instructions\n${KURA_DEFAULTS.systemPrompt}`
const NOW = new Date()

function contextFor(c: Case): string {
    const chosen = c.botChosen !== false
    // The route's reply line: only for a Nepali or mixed message (an English guess never pushes Nepali into English).
    const script = detectScript(c.prompt).script
    const reply = script === 'english' ? undefined : scriptInstruction(script).replace('the visitor', 'they')
    return turnContext({ name: 'Sita', workspace: 'Himalaya Dental', bot: chosen ? { name: 'Himalaya Dental' } : null, botCount: 2, page: '/kura', reply, now: NOW })
}

// ─── The run ──────────────────────────────────────────────────────────────────

interface Result {
    id: string
    lang: Case['lang']
    prompt: string
    expect: string
    got: string
    args: Record<string, unknown> | null
    toolOk: boolean
    argsOk: boolean | null
    textInstead: boolean
    text: string
    ms: number
    error?: string
    argMisses?: string[]
}

function env(name: string): string {
    return (process.env[name] ?? '').trim()
}

function loadEnv() {
    for (const f of ['.env.local']) {
        const p = join(appDir, f)
        if (existsSync(p) && typeof process.loadEnvFile === 'function') {
            try { process.loadEnvFile(p) } catch { /* a broken file: the checks below name what is missing */ }
        }
    }
}

function checkArgs(expected: Record<string, ArgCheck> | undefined, got: Record<string, unknown>): string[] {
    if (!expected) return []
    const misses: string[] = []
    for (const [key, want] of Object.entries(expected)) {
        const v = got[key]
        if (typeof want === 'object') {
            const s = typeof v === 'string' ? v.toLowerCase() : ''
            if (!want.contains.some((w) => s.includes(w.toLowerCase()))) misses.push(`${key}: wanted one of ${want.contains.join('/')}, got ${JSON.stringify(v ?? null)}`)
        } else if (v !== want) {
            misses.push(`${key}: wanted ${JSON.stringify(want)}, got ${JSON.stringify(v ?? null)}`)
        }
    }
    return misses
}

const median = (xs: number[]): number => {
    if (!xs.length) return 0
    const s = [...xs].sort((a, b) => a - b)
    const m = Math.floor(s.length / 2)
    return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2)
}
const pct = (n: number, d: number): string => (d ? `${((100 * n) / d).toFixed(1)}%` : 'n/a')

interface ChatResponse {
    choices?: { message?: { content?: string | null; tool_calls?: { function?: { name?: string; arguments?: string } }[] } }[]
}

async function runCase(c: Case, url: string, headers: Record<string, string>, model: string, tools: ReturnType<typeof toolDefs>): Promise<Result> {
    // The same first step as Kura's route (lib/ai/intent.ts): clear asks require a tool; "remember" offers only that tool.
    const intent = kuraIntent(c.prompt)
    const stepTools = intent === 'remember' && tools.some((t) => t.function.name === 'remember') ? tools.filter((t) => t.function.name === 'remember') : tools
    const offered = stepTools.map((t) => t.function.name)
    const body = {
        model,
        messages: [
            { role: 'system', content: INSTRUCTIONS },
            { role: 'user', content: c.prompt },
            { role: 'system', content: contextFor(c) },
        ],
        tools: stepTools,
        tool_choice: intent === 'free' ? 'auto' : 'required',
        temperature: process.env.KURA_EVAL_TEMP ? Number(process.env.KURA_EVAL_TEMP) : KURA_DEFAULTS.temperature,
        top_p: KURA_DEFAULTS.topP,
        top_k: KURA_DEFAULTS.topK,
        max_tokens: 512,
        chat_template_kwargs: { enable_thinking: KURA_DEFAULTS.think },
        stream: false,
    }
    const started = Date.now()
    const base: Omit<Result, 'got' | 'args' | 'toolOk' | 'argsOk' | 'textInstead' | 'text' | 'ms'> = { id: c.id, lang: c.lang, prompt: c.prompt, expect: c.expect }
    try {
        const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(120_000) })
        const ms = Date.now() - started
        if (!res.ok) {
            return { ...base, got: 'error', args: null, toolOk: false, argsOk: null, textInstead: false, text: '', ms, error: `HTTP ${res.status}: ${(await res.text()).slice(0, 200)}` }
        }
        const json = (await res.json()) as ChatResponse
        const msg = json.choices?.[0]?.message
        const text = (msg?.content ?? '').trim()
        // Kura's middleware turns a tool call written as text into a real one (lib/ai/text-tool-calls.ts): score it the same.
        const written = msg?.tool_calls?.length ? null : parseTextToolCall(text, offered)
        const call = msg?.tool_calls?.[0]?.function ?? (written ? { name: written.name, arguments: JSON.stringify(written.input) } : undefined)
        const got = call?.name ?? 'none'
        let args: Record<string, unknown> | null = null
        if (call) {
            try {
                const parsed: unknown = JSON.parse(call.arguments || '{}')
                args = parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {}
            } catch {
                args = { _unparsed: call.arguments ?? '' }
            }
        }
        // The server's own corrections from the person's words (lib/ai/tools-jawaf.ts): what the read really uses.
        if (args && got === 'bookings') { const d = saidBookingDay(c.prompt); if (d) args = { ...args, day: d } }
        if (args && got === 'conversations' && !args.channel && saidCalls(c.prompt)) args = { ...args, channel: 'call' }
        const toolOk = got === c.expect
        const misses = toolOk && c.args && args ? checkArgs(c.args, args) : []
        return {
            ...base, got, args, toolOk,
            argsOk: toolOk && c.args ? misses.length === 0 : null,
            textInstead: c.expect !== 'none' && !call && text.length > 0,
            text: text.slice(0, 300),
            ms,
            ...(misses.length ? { argMisses: misses } : {}),
        }
    } catch (err) {
        return { ...base, got: 'error', args: null, toolOk: false, argsOk: null, textInstead: false, text: '', ms: Date.now() - started, error: err instanceof Error ? err.message : String(err) }
    }
}

async function main() {
    const argv = process.argv.slice(2)
    const tools = toolDefs(true)

    if (argv.includes('--tokens')) {
        const toolChars = JSON.stringify(tools).length
        const ruleChars = INSTRUCTIONS.length
        console.log(`Tools: ${tools.length}, ${toolChars} characters, about ${Math.round(toolChars / 3.3)} tokens (KURA_TOOLS_TOKENS = ${KURA_TOOLS_TOKENS}).`)
        console.log(`System text: ${ruleChars} characters, about ${Math.round(ruleChars / 3.3)} tokens.`)
        return
    }

    loadEnv()
    const missing = ['LLAMA_BASE_URL', 'BOLI_UPSTREAM_MODEL'].filter((k) => !env(k))
    if (missing.length) {
        console.error(`${missing.join(' and ')} ${missing.length > 1 ? 'are' : 'is'} not set (environment or apps/main/.env.local).`)
        process.exit(1)
    }
    const origin = env('LLAMA_BASE_URL').replace(/\/+$/, '').replace(/\/v1$/, '')
    const url = `${origin}/v1/chat/completions`
    const headers: Record<string, string> = { 'content-type': 'application/json' }
    const key = env('LLAMA_API_KEY')
    if (key) headers.authorization = `Bearer ${key}`
    const model = env('BOLI_UPSTREAM_MODEL')

    const only = argv.find((a) => a.startsWith('--only='))?.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean)
    const cases = only?.length ? CASES.filter((c) => only.includes(c.id)) : CASES
    console.log(`Kura tools eval: ${cases.length} prompts, ${tools.length} tools, temperature ${process.env.KURA_EVAL_TEMP ?? KURA_DEFAULTS.temperature}, thinking ${KURA_DEFAULTS.think ? 'on' : 'off'}.`)
    console.log('Model: BOLI_UPSTREAM_MODEL at LLAMA_BASE_URL (values not printed).\n')

    // One at a time: llama-server on the Mac has one slot, and parallel requests would only queue and skew latency.
    const results: Result[] = []
    for (const c of cases) {
        const r = await runCase(c, url, headers, model, toolDefs(c.botChosen !== false))
        results.push(r)
        const mark = r.error ? 'ERR ' : r.toolOk && r.argsOk !== false ? 'PASS' : 'FAIL'
        const detail = r.error
            ? r.error
            : `${r.got}${r.args ? ` ${JSON.stringify(r.args)}` : ''}${r.toolOk ? '' : ` (wanted ${r.expect})`}${r.argMisses ? ` - ${r.argMisses.join('; ')}` : ''}${r.textInstead ? ` - answered in text: "${r.text.slice(0, 80)}"` : ''}`
        console.log(`${mark} ${c.id.padEnd(4)} ${String(r.ms).padStart(6)} ms  ${c.prompt.slice(0, 50).padEnd(50)}  ${detail}`)
    }

    const ran = results.filter((r) => !r.error)
    const toolCases = ran.filter((r) => r.expect !== 'none')
    const argCases = ran.filter((r) => r.argsOk !== null)
    const totals = {
        prompts: results.length,
        errors: results.length - ran.length,
        toolChoice: { right: ran.filter((r) => r.toolOk).length, of: ran.length },
        argumentsRight: { right: argCases.filter((r) => r.argsOk).length, of: argCases.length },
        passed: ran.filter((r) => r.toolOk && r.argsOk !== false).length,
        answeredInTextInstead: { n: toolCases.filter((r) => r.textInstead).length, of: toolCases.length },
        noneRight: { right: ran.filter((r) => r.expect === 'none' && r.toolOk).length, of: ran.filter((r) => r.expect === 'none').length },
        byLang: Object.fromEntries((['en', 'rom', 'deva'] as const).map((l) => {
            const rs = ran.filter((r) => r.lang === l)
            return [l, { toolChoice: pct(rs.filter((r) => r.toolOk).length, rs.length), n: rs.length }]
        })),
        medianMs: median(ran.map((r) => r.ms)),
    }

    console.log('\nTotals')
    console.log(`  Tool choice:        ${totals.toolChoice.right}/${totals.toolChoice.of} (${pct(totals.toolChoice.right, totals.toolChoice.of)})`)
    console.log(`  Arguments:          ${totals.argumentsRight.right}/${totals.argumentsRight.of} (${pct(totals.argumentsRight.right, totals.argumentsRight.of)}) of the cases with the right tool`)
    console.log(`  Passed (both):      ${totals.passed}/${ran.length} (${pct(totals.passed, ran.length)})`)
    console.log(`  Text instead:       ${totals.answeredInTextInstead.n}/${totals.answeredInTextInstead.of} (${pct(totals.answeredInTextInstead.n, totals.answeredInTextInstead.of)}) of the cases that needed a tool`)
    console.log(`  Chit-chat, no tool: ${totals.noneRight.right}/${totals.noneRight.of}`)
    console.log(`  By language:        ${Object.entries(totals.byLang).map(([l, v]) => `${l} ${v.toolChoice} (${v.n})`).join(', ')}`)
    console.log(`  Median latency:     ${totals.medianMs} ms`)
    if (totals.errors) console.log(`  Errors:             ${totals.errors}`)

    const date = NOW.toLocaleDateString('en-CA', { timeZone: 'Asia/Kathmandu' })
    const outDir = join(here, 'results')
    mkdirSync(outDir, { recursive: true })
    const out = join(outDir, `kura-tools-${date}.json`)
    writeFileSync(out, `${JSON.stringify({
        ranAt: NOW.toISOString(),
        settings: { temperature: KURA_DEFAULTS.temperature, topP: KURA_DEFAULTS.topP, topK: KURA_DEFAULTS.topK, think: KURA_DEFAULTS.think, tools: [...KURA_TOOL_ORDER] },
        totals,
        results,
    }, null, 2)}\n`)
    console.log(`\nWrote ${out}`)
}

main().catch((err: unknown) => {
    console.error(err instanceof Error ? err.message : err)
    process.exit(1)
})
