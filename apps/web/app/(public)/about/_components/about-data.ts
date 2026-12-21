import { BOLI_CHAT, KURA, RATE_LIMIT_PER_MIN, WELCOME_CREDITS } from "@repo/boli"

/*
 * The About page's facts, in one place (moved unchanged from the round-4 page, 2026-12-10). Prices, limits and model
 * names come from @repo/boli; the survey numbers are our own from November 2026. No company or person names.
 */

/** The same question, typed three ways (illustrative, the way people in Nepal type). */
export const TYPED = [
    { how: "Romanized", line: "mero exam sakiyo, aba k garne?" },
    { how: "English", line: "My exam is over, what should I do now?" },
    { how: "Both at once", line: "exam sakiyo, now what? kei idea cha?" },
] as const

export const PAINS = [
    {
        title: "No open model you could simply call",
        line: "Open weights that read Nepali exist. A hosted one, with a key you get in a minute and a price on the page, did not.",
        answer: "Now: a key in a minute and every price on the page.",
    },
    {
        title: "Local models need hardware and upkeep",
        line: "A GPU, enough memory, updates and someone to keep it running. A laptop runs out of memory long before it runs a product.",
        answer: "Now: we run the machines; you call an API.",
    },
    {
        title: "Businesses do not want to run models",
        line: "A shop or a startup wants an answer from an API, not a server to look after.",
        answer: "Now: one API, with the OpenAI SDKs you already use.",
    },
    {
        title: "Foreign APIs are priced in dollars",
        line: "A dollar card, an exchange rate and a bill you cannot plan in rupees - before you know if the model reads Romanized Nepali at all.",
        answer: "Now: rupees, eSewa or Khalti, and 1 credit is Rs 1.",
    },
] as const

export type Mark = "today" | "next" | "later" | "no"

/** The fourteen checks (from our survey, November 2026) and where Boli stands on each today. */
export const CHECKS: readonly { name: string; boli: Mark }[] = [
    { name: "Instant self-serve API key", boli: "today" },
    { name: "Free credits to start", boli: "today" },
    { name: "Public prices in local currency", boli: "today" },
    { name: "A playground to try the model", boli: "today" },
    { name: "Public docs", boli: "today" },
    { name: "SDKs, or an OpenAI-compatible API", boli: "today" },
    { name: "A model that reads Nepali", boli: "today" },
    { name: "Published rate limits", boli: "today" },
    { name: "Document reading (OCR)", boli: "later" },
    { name: "Speech to text with streaming", boli: "later" },
    { name: "Text to speech with voices", boli: "later" },
    { name: "Translation and transliteration", boli: "no" },
    { name: "Higher-level products (agents, dubbing)", boli: "next" },
    { name: "A startup programme", boli: "no" },
]

/** "next" = in pilot now (Jawaf, a business answer product, counts as the first higher-level product). */
export const MARK_LABEL: Record<Mark, string> = { today: "Boli today", next: "In pilot", later: "Later", no: "Not yet" }

export const DECISIONS = {
    open: {
        title: "Open models only",
        line: "Nothing closed behind Boli. If we say open, it is open weights you could run yourself - we just run them for you.",
    },
    tested: {
        title: "Tested on the way people type",
        line: `We put a short list of open models, small enough to serve cheaply, through the same English, Romanized and mixed prompts. ${BOLI_CHAT.label} gave the best answers for what it costs to run, so it became ${BOLI_CHAT.id}.`,
    },
    compatible: {
        title: "OpenAI-compatible",
        line: "The SDKs people already use work with a new base URL and a Boli key. No new client to learn, nothing to rewrite.",
    },
    rupees: {
        title: "Rupees, eSewa and Khalti",
        line: `Prices per million tokens in NPR, on the page. ${WELCOME_CREDITS} free credits to start, top-ups with eSewa or Khalti, credits that never expire.`,
    },
    noPrompts: {
        title: "The API stores no prompts",
        line: "API calls keep metadata only - model, tokens, cost, time and status. Never your prompts or the answers.",
    },
} as const

/** Product order from plan/main/jawaf/jawaf-v1.md (2026-11-25): chat and the API live, Jawaf in pilot, then the rest. */
export const ROADMAP: readonly { stage: string; title: string; line: string; now?: boolean }[] = [
    { stage: "Live", title: "Chat", line: `${KURA.name}: chat with ${BOLI_CHAT.id}, an open model that reads Romanized Nepali, the way you already type.`, now: true },
    { stage: "Live", title: "API", line: "The same model from your own code - OpenAI-compatible, priced per token in rupees.", now: true },
    { stage: "Pilot", title: "Jawaf", line: "Answers a business's customers from its own website, files and facts - and says so when it does not know." },
    { stage: "Later", title: "Kagaj - documents", line: "Read images and PDFs in Nepali, English or both - a scanned bill becomes text, or fields as JSON." },
    { stage: "Later", title: "Swar - speech", line: "Talk in Nepali and get text back; hear answers read aloud in a Nepali voice." },
    { stage: "Later", title: "Fine-tuning and hosting", line: "Your data, an open model tuned on it, and Boli running it for you." },
]

export const PRINCIPLES: readonly { title: string; line: string }[] = [
    { title: "Open models only", line: "No closed model behind Boli, ever. If we say open, it is open weights you could run yourself." },
    { title: "Priced in rupees", line: `Per-token prices in NPR, on the page. ${WELCOME_CREDITS} free credits, eSewa and Khalti, credits that never expire.` },
    { title: "The API stores no prompts", line: "API calls keep metadata only - model, tokens, cost, time. Never your prompts or the answers." },
    { title: "Said plainly", line: `Limits stated up front - ${RATE_LIMIT_PER_MIN} requests a minute - and the model's weak spots named, not hidden.` },
]
