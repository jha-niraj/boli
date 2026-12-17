import { and, asc, db, desc, eq, sql } from "@repo/db"
import { jawafFactSection, jawafQa } from "@repo/db/schema"
import { factBody } from "../indexer"

/**
 * The fact sheet a voice call carries (plan/main/jawaf/jawaf-voice.md task 4). One Sarvam agent answers for every bot,
 * so a business's knowledge travels with each call as the `business_facts` input variable (agent.md). It is built from
 * what the owner APPROVED only: the fact sections in their order, then the Q&A (the owner's own first, newest first),
 * as plain text, trimmed to a byte budget. Anything left out is answered on the call with "the team will call back"
 * (leave_message). The size is recorded on the call (`jawaf_call.fact_sheet_bytes`), so we see what the agent was given.
 */

/** UTF-8 bytes. Sarvam's limit on one input variable is still to be measured; start here (Devanagari is 3 bytes a letter). */
export const VOICE_FACT_SHEET_BYTES = 6000

/** One section never takes more than this share of the budget, so Prices cannot push Hours and Location out. */
const SECTION_SHARE = 0.4
/** At most this many Q&A pairs are considered (the rest would not fit anyway). */
const QA_LIMIT = 60
const QA_ANSWER_CHARS = 400

export interface FactSheetSection {
    title: string
    body: string
}

export interface FactSheetQa {
    question: string
    answer: string
}

export interface FactSheet {
    text: string
    bytes: number
    /** True when something approved was left out or cut to fit the budget. */
    truncated: boolean
}

const encoder = new TextEncoder()
const byteLength = (s: string) => encoder.encode(s).length

/** The longest start of `s` that fits in `max` bytes, cut at a line or word end, never inside a letter. */
function clipBytes(s: string, max: number): string {
    if (max <= 0) return ""
    if (byteLength(s) <= max) return s
    // Binary search on characters (code points), so a Devanagari letter is never split.
    const chars = Array.from(s)
    let lo = 0
    let hi = chars.length
    while (lo < hi) {
        const mid = Math.ceil((lo + hi) / 2)
        if (byteLength(chars.slice(0, mid).join("")) <= max) lo = mid
        else hi = mid - 1
    }
    const head = chars.slice(0, lo).join("")
    const cut = Math.max(head.lastIndexOf("\n"), head.lastIndexOf(" "))
    return (cut > head.length * 0.6 ? head.slice(0, cut) : head).trimEnd()
}

/** Plain text for speech: no markdown marks, no runs of blank lines. */
function plain(s: string): string {
    return s
        .replace(/\r/g, "")
        .replace(/^#{1,6}\s+/gm, "")
        .replace(/\*\*|__|`/g, "")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
        .replace(/[ \t]+\n/g, "\n")
        .replace(/\n{3,}/g, "\n\n")
        .trim()
}

/**
 * The sheet from rows already read (pure; the tests and the Settings preview use this). Sections go first, each capped
 * at a share of the budget; Q&A pairs fill what is left, whole pairs only.
 */
export function buildFactSheet(input: { sections: FactSheetSection[]; qas: FactSheetQa[]; budget?: number }): FactSheet {
    const budget = input.budget ?? VOICE_FACT_SHEET_BYTES
    const parts: string[] = []
    let used = 0
    let truncated = false
    const room = () => budget - used - (parts.length ? 2 : 0)

    for (const s of input.sections) {
        const body = plain(s.body)
        if (!body) continue
        const block = `${s.title.trim()}:\n${body}`
        const cap = Math.min(room(), Math.floor(budget * SECTION_SHARE))
        const fitted = byteLength(block) <= cap ? block : clipBytes(block, cap)
        if (fitted !== block) truncated = true
        if (byteLength(fitted) <= s.title.length + 2) { truncated = true; continue }
        used += byteLength(fitted) + (parts.length ? 2 : 0)
        parts.push(fitted)
    }

    const qaLines: string[] = []
    for (const q of input.qas) {
        const question = plain(q.question).replace(/\s+/g, " ")
        const answer = plain(q.answer).replace(/\s+/g, " ")
        if (!question || !answer) continue
        const line = `Q: ${question}\nA: ${answer.length > QA_ANSWER_CHARS ? `${clipBytes(answer, QA_ANSWER_CHARS)} ...` : answer}`
        const heading = qaLines.length ? 0 : byteLength("Questions people ask:\n") + (parts.length ? 2 : 0)
        const cost = byteLength(line) + (qaLines.length ? 1 : 0) + heading
        if (used + cost > budget) { truncated = true; break }
        used += cost
        qaLines.push(line)
    }
    if (qaLines.length) parts.push(`Questions people ask:\n${qaLines.join("\n")}`)

    const text = parts.join("\n\n")
    return { text, bytes: byteLength(text), truncated }
}

/**
 * The bot's sheet from the database: approved fact sections (their order) and approved Q&A (the owner's own first,
 * then newest). One round trip. `budget` defaults to VOICE_FACT_SHEET_BYTES.
 */
export async function loadFactSheet(botId: string, opts: { budget?: number } = {}): Promise<FactSheet> {
    const [sections, qas] = await db.batch([
        db.select({ title: jawafFactSection.title, text: jawafFactSection.text, table: jawafFactSection.table })
            .from(jawafFactSection)
            .where(and(eq(jawafFactSection.botId, botId), eq(jawafFactSection.approved, true)))
            .orderBy(asc(jawafFactSection.sort)),
        db.select({ question: jawafQa.question, answer: jawafQa.answer })
            .from(jawafQa)
            .where(and(eq(jawafQa.botId, botId), eq(jawafQa.approved, true)))
            .orderBy(sql`case when ${jawafQa.source} = 'owner' then 0 else 1 end`, desc(jawafQa.updatedAt))
            .limit(QA_LIMIT),
    ])
    return buildFactSheet({
        sections: sections.map((s) => ({ title: s.title, body: factBody(s) })),
        qas,
        budget: opts.budget,
    })
}
