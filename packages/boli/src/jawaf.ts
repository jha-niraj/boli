/**
 * Jawaf's contract (plan/main/jawaf/jawaf-v1.md): prices, limits, business types, tones and the plain value lists the
 * dashboard, the server and the database agree on. Browser-safe: no env reads, no server imports. Change a price or a
 * limit here and nowhere else.
 */
import { MICRO_PER_CREDIT } from "./boli"

// ---------------------------------------------------------------------------------------------------------------------
// Money (credits only; 1 credit = Rs 1; stored in integer micro-credits)
// ---------------------------------------------------------------------------------------------------------------------

export const JAWAF_PRICES = {
    /** One visitor answer (answered OR not-found) after the workspace's free answers this month. Rs 0.50. */
    answerMicro: MICRO_PER_CREDIT / 2,
    /** One web page read for the first time, after the bot's free pages. */
    pageMicro: MICRO_PER_CREDIT,
    /** One page of an uploaded file (PDF / image / Word, read once). */
    filePageMicro: 2 * MICRO_PER_CREDIT,
    /** "Powered by Boli" removed, per month. */
    brandingMonthlyMicro: 500 * MICRO_PER_CREDIT,
    /** Free visitor answers per WORKSPACE per month (resets on the 1st, Nepal time). Playground answers are always free. */
    freeAnswersPerMonth: 100,
    /** Free web pages per BOT (first reads only; re-reads of a page never charge). */
    freePagesPerBot: 20,
} as const

/** Characters of plain text counted as one "page" for a Word / TXT file (OCR'd files count real pages). */
export const JAWAF_TEXT_CHARS_PER_PAGE = 3000

// ---------------------------------------------------------------------------------------------------------------------
// Limits (per bot; an admin can raise them per bot through `limits` overrides)
// ---------------------------------------------------------------------------------------------------------------------

export const JAWAF_LIMITS = {
    pagesPerBot: 200,
    filesPerBot: 50,
    fileMaxBytes: 20 * 1024 * 1024,
    /** Bots per workspace (a sanity cap). */
    botsPerWorkspace: 10,
    qaPerBot: 1000,
    phrasingsPerQa: 10,
    notesPerBot: 200,
    suggestedQuestions: 6,
    customFields: 8,
    customSections: 8,
    questionChars: 1000,
    answerChars: 4000,
    noteChars: 50_000,
    /** Days between automatic re-reads of a bot's website (only pages whose sitemap says they changed, or say nothing). */
    rereadDays: 14,
    /** Visitor memory on the same device. */
    visitorMemoryDays: 30,
} as const

export interface JawafLimitOverrides {
    pagesPerBot?: number
    filesPerBot?: number
    fileMaxBytes?: number
}

/** The limits a bot runs with: the defaults, raised by its overrides. */
export function jawafLimitsFor(overrides: JawafLimitOverrides | null | undefined) {
    const o = overrides ?? {}
    const pick = (v: number | undefined, d: number) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.round(v) : d)
    return {
        pagesPerBot: pick(o.pagesPerBot, JAWAF_LIMITS.pagesPerBot),
        filesPerBot: pick(o.filesPerBot, JAWAF_LIMITS.filesPerBot),
        fileMaxBytes: pick(o.fileMaxBytes, JAWAF_LIMITS.fileMaxBytes),
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// Value lists (the database stores these ids; labels are UI copy)
// ---------------------------------------------------------------------------------------------------------------------

export const JAWAF_BUSINESS_TYPES = ["education", "clinic", "shop", "hotel", "real_estate", "other"] as const
export type JawafBusinessType = (typeof JAWAF_BUSINESS_TYPES)[number]

export const JAWAF_BUSINESS_TYPE_INFO: Record<JawafBusinessType, { label: string; example: string; suggested: string[] }> = {
    education: {
        label: "Education or consultancy",
        example: "Schools, colleges, IELTS and abroad-study consultancies",
        suggested: ["What courses do you offer?", "How much is the fee?", "Admission kahile khulcha?", "कक्षा कति बजे सुरु हुन्छ?"],
    },
    clinic: {
        label: "Clinic or hospital",
        example: "Clinics, hospitals, dental and eye care",
        suggested: ["Which doctors are available today?", "OPD ko time kati ho?", "Do you take appointments online?", "कुन कुन सेवा छन्?"],
    },
    shop: {
        label: "Shop",
        example: "Retail, electronics, clothing, online stores",
        suggested: ["Do you deliver outside Kathmandu?", "Esko price kati ho?", "What payment methods do you accept?", "पसल कति बजे खुल्छ?"],
    },
    hotel: {
        label: "Hotel or travel",
        example: "Hotels, homestays, trekking and travel agencies",
        suggested: ["What are your room rates?", "Airport pickup huncha?", "Do you arrange trekking permits?", "चेक-इन कति बजे हो?"],
    },
    real_estate: {
        label: "Real estate",
        example: "Housing, land, apartments, agents",
        suggested: ["What projects are available now?", "Bank loan milcha?", "Where is the site office?", "किस्तामा तिर्न मिल्छ?"],
    },
    other: { label: "Something else", example: "Any business with questions to answer", suggested: ["What do you do?", "Kaha cha office?", "How can I contact you?"] },
}

/**
 * Sectors a prospect or a pilot request can name (the searchable Sector picker, with "Other" for anything else). The
 * LABEL is what is stored (`jawaf_prospect.sector` is free text), so an older typed value and an Other value read the
 * same way. `type` is the business type the sector usually maps to; `keywords` are extra words search matches.
 */
export const JAWAF_SECTORS: readonly { label: string; type: JawafBusinessType; keywords?: readonly string[] }[] = [
    { label: "Education (school or college)", type: "education", keywords: ["school", "college", "institute", "tuition"] },
    { label: "Abroad study consultancy", type: "education", keywords: ["consultancy", "IELTS", "PTE", "visa"] },
    { label: "Health clinic", type: "clinic", keywords: ["clinic", "dental", "eye", "polyclinic", "pharmacy"] },
    { label: "Hospital", type: "clinic", keywords: ["hospital", "health"] },
    { label: "Retail shop", type: "shop", keywords: ["shop", "store", "electronics", "clothing"] },
    { label: "Online store", type: "shop", keywords: ["ecommerce", "online shop", "delivery"] },
    { label: "Restaurant or cafe", type: "other", keywords: ["restaurant", "cafe", "food", "bakery"] },
    { label: "Hotel or homestay", type: "hotel", keywords: ["hotel", "homestay", "resort", "guest house"] },
    { label: "Travel or trekking", type: "hotel", keywords: ["travel", "trekking", "tour", "ticketing"] },
    { label: "Real estate", type: "real_estate", keywords: ["housing", "land", "apartment"] },
    { label: "Finance or cooperative", type: "other", keywords: ["bank", "cooperative", "microfinance", "remittance"] },
    { label: "Insurance", type: "other", keywords: ["life insurance", "non-life"] },
    { label: "IT or software", type: "other", keywords: ["software", "tech", "IT", "app"] },
    { label: "Telecom or ISP", type: "other", keywords: ["internet", "ISP", "telecom"] },
    { label: "Automobile", type: "shop", keywords: ["car", "bike", "showroom", "workshop"] },
    { label: "Beauty or salon", type: "other", keywords: ["salon", "parlour", "spa", "beauty"] },
    { label: "Fitness or gym", type: "other", keywords: ["gym", "yoga", "fitness"] },
    { label: "Legal services", type: "other", keywords: ["law firm", "lawyer", "legal"] },
    { label: "NGO or INGO", type: "other", keywords: ["non-profit", "NGO", "INGO"] },
    { label: "Government office", type: "other", keywords: ["government", "municipality", "ward office"] },
    { label: "Manufacturing", type: "other", keywords: ["factory", "industry"] },
    { label: "Logistics or courier", type: "other", keywords: ["courier", "delivery", "cargo"] },
    { label: "Events", type: "other", keywords: ["event", "wedding", "venue"] },
    { label: "Media", type: "other", keywords: ["news", "media", "agency", "marketing"] },
]

/** Sector options for `ComboSelect` (value = label). */
export function jawafSectorOptions(): { value: string; label: string; keywords?: readonly string[] }[] {
    return JAWAF_SECTORS.map((s) => ({ value: s.label, label: s.label, keywords: s.keywords }))
}

/** Business type options for `ComboSelect`; the example ("Schools, colleges...") is searchable too. */
export function jawafBusinessTypeOptions(): { value: JawafBusinessType; label: string; keywords: readonly string[] }[] {
    return JAWAF_BUSINESS_TYPES.map((t) => ({ value: t, label: JAWAF_BUSINESS_TYPE_INFO[t].label, keywords: [JAWAF_BUSINESS_TYPE_INFO[t].example] }))
}

export const JAWAF_TONES = ["friendly", "professional", "casual", "formal"] as const
export type JawafTone = (typeof JAWAF_TONES)[number]
export const JAWAF_TONE_LABELS: Record<JawafTone, string> = { friendly: "Friendly", professional: "Professional", casual: "Casual", formal: "Formal" }

export const JAWAF_LENGTHS = ["short", "balanced", "detailed"] as const
export type JawafLength = (typeof JAWAF_LENGTHS)[number]
export const JAWAF_LENGTH_LABELS: Record<JawafLength, string> = { short: "Short", balanced: "Balanced", detailed: "Detailed" }

export const JAWAF_SCRIPTS = ["devanagari", "romanized", "english", "mixed"] as const
export type JawafScript = (typeof JAWAF_SCRIPTS)[number]
export const JAWAF_SCRIPT_LABELS: Record<JawafScript, string> = {
    devanagari: "Nepali (Devanagari)",
    romanized: "Romanized Nepali",
    english: "English",
    mixed: "Mixed",
}

/** `call` = a voice call (plan/main/jawaf/jawaf-voice.md); its details live on jawaf_call. */
export const JAWAF_CHANNELS = ["link", "qr", "widget", "api", "playground", "call"] as const
export type JawafChannel = (typeof JAWAF_CHANNELS)[number]
/** Channels a typed question can come from (a call arrives through the voice path, never the text ask). */
export const JAWAF_TEXT_CHANNELS = ["link", "qr", "widget", "api", "playground"] as const satisfies readonly JawafChannel[]
export const JAWAF_CHANNEL_LABELS: Record<JawafChannel, string> = {
    link: "Link", qr: "QR code", widget: "Website widget", api: "API", playground: "Playground", call: "Call",
}

// --- voice calls and bookings (plan/main/jawaf/jawaf-voice.md) -------------------------------------------------------
// Text columns typed from these lists (no pg enums: a new value needs no migration). Shared with the browser.

/** `ne-hi-voice` = the agent speaks Nepali text in a Hindi Bulbul voice (the default); `en` = English. */
export const JAWAF_VOICE_LANGUAGES = ["ne-hi-voice", "en"] as const
export type JawafVoiceLanguage = (typeof JAWAF_VOICE_LANGUAGES)[number]
export const JAWAF_VOICE_LANGUAGE_LABELS: Record<JawafVoiceLanguage, string> = { "ne-hi-voice": "Nepali", en: "English" }

/** `hold` = a call holds the time and staff confirm it; `direct` = a free time is booked at once. */
export const JAWAF_BOOKING_MODES = ["hold", "direct"] as const
export type JawafBookingMode = (typeof JAWAF_BOOKING_MODES)[number]
export const JAWAF_BOOKING_MODE_LABELS: Record<JawafBookingMode, string> = { hold: "Hold for staff to confirm", direct: "Book directly" }

/** Where a call was started: the Playground's Practice call, Call us on the public page, or the website widget. */
export const JAWAF_CALL_SOURCES = ["practice", "public", "widget"] as const
export type JawafCallSource = (typeof JAWAF_CALL_SOURCES)[number]
export const JAWAF_CALL_SOURCE_LABELS: Record<JawafCallSource, string> = { practice: "Practice call", public: "Public page", widget: "Website widget" }

export const JAWAF_CALL_STATUSES = ["in_progress", "completed", "failed"] as const
export type JawafCallStatus = (typeof JAWAF_CALL_STATUSES)[number]
export const JAWAF_CALL_STATUS_LABELS: Record<JawafCallStatus, string> = { in_progress: "In progress", completed: "Completed", failed: "Failed" }

/**
 * What a voice call costs on Sarvam's side. Sarvam voice agent, pay as you go: Rs 3.50 (INR) a minute, as seen on
 * Sarvam's pricing page 2026-12-14 (telephony is extra and a browser call has none; re-check before pricing calls).
 * Billed per started minute until Sarvam reports its own billed length. Credits are NPR (1 credit = Rs 1), and the
 * Nepali rupee is pegged at 1.6 to the Indian rupee, so a minute is 5.60 credits. Integer micro units.
 */
export const SARVAM_VOICE_RATE = {
    /** Rs 3.50 INR a minute, in micro-INR (seen 2026-12-14). */
    inrMicroPerMinute: 3_500_000,
    /** The NPR peg, as a fraction (1 INR = 16 / 10 NPR). */
    nprPerInr: { num: 16, den: 10 },
    /** 3.50 x 1.6 = 5.60 credits a minute, in micro-credits. */
    creditsMicroPerMinute: (3_500_000 * 16) / 10,
} as const

/** boli-chat's review of a call. */
export const JAWAF_CALL_REVIEW_STATUSES = ["pending", "running", "done", "failed"] as const
export type JawafCallReviewStatus = (typeof JAWAF_CALL_REVIEW_STATUSES)[number]

export const JAWAF_RESOURCE_KINDS = ["staff", "room"] as const
export type JawafResourceKind = (typeof JAWAF_RESOURCE_KINDS)[number]
export const JAWAF_RESOURCE_KIND_LABELS: Record<JawafResourceKind, string> = { staff: "Staff", room: "Room" }

export const JAWAF_BOOKING_STATUSES = ["held", "confirmed", "cancelled", "done", "no_show"] as const
export type JawafBookingStatus = (typeof JAWAF_BOOKING_STATUSES)[number]
export const JAWAF_BOOKING_STATUS_LABELS: Record<JawafBookingStatus, string> = {
    held: "Held", confirmed: "Confirmed", cancelled: "Cancelled", done: "Done", no_show: "Did not come",
}
/** The statuses that take up a time. The database's no-overlap rule (scripts/jawaf-voice.sql) uses the same list. */
export const JAWAF_LIVE_BOOKING_STATUSES = ["held", "confirmed"] as const satisfies readonly JawafBookingStatus[]

export const JAWAF_BOOKING_CREATORS = ["call", "staff", "kura"] as const
export type JawafBookingCreator = (typeof JAWAF_BOOKING_CREATORS)[number]

export const JAWAF_FOLLOW_UP_STATUSES = ["open", "done"] as const
export type JawafFollowUpStatus = (typeof JAWAF_FOLLOW_UP_STATUSES)[number]

export const JAWAF_BOT_STATUSES = ["draft", "live"] as const
export type JawafBotStatus = (typeof JAWAF_BOT_STATUSES)[number]

/** Setup steps in order (onboarding + checklist). `done` = the checklist is complete. */
export const JAWAF_SETUP_STEPS = ["business", "pages", "reading", "review", "try", "share", "done"] as const
export type JawafSetupStep = (typeof JAWAF_SETUP_STEPS)[number]

export const JAWAF_FACT_KEYS = ["about", "services", "prices", "hours", "location", "policies", "custom"] as const
export type JawafFactKey = (typeof JAWAF_FACT_KEYS)[number]
export const JAWAF_FACT_TITLES: Record<JawafFactKey, string> = {
    about: "About",
    services: "Services",
    prices: "Prices and fees",
    hours: "Hours",
    location: "Location and contact",
    policies: "Policies",
    custom: "More",
}

export const JAWAF_SOURCE_KINDS = ["site", "url", "file", "qa_csv"] as const
export type JawafSourceKind = (typeof JAWAF_SOURCE_KINDS)[number]
export const JAWAF_SOURCE_STATUSES = ["queued", "reading", "ready", "failed"] as const
export type JawafSourceStatus = (typeof JAWAF_SOURCE_STATUSES)[number]

export const JAWAF_PAGE_STATUSES = ["included", "excluded"] as const
export type JawafPageStatus = (typeof JAWAF_PAGE_STATUSES)[number]
export const JAWAF_PAGE_READ_STATUSES = ["pending", "read", "failed", "removed"] as const
export type JawafPageReadStatus = (typeof JAWAF_PAGE_READ_STATUSES)[number]
export const JAWAF_PAGE_CHANGES = ["new", "changed", "removed"] as const
export type JawafPageChange = (typeof JAWAF_PAGE_CHANGES)[number]

export const JAWAF_QA_SOURCES = ["owner", "fix", "import", "draft"] as const
export type JawafQaSource = (typeof JAWAF_QA_SOURCES)[number]

export const JAWAF_NOTE_KINDS = ["note", "table"] as const
export type JawafNoteKind = (typeof JAWAF_NOTE_KINDS)[number]

/** What a chunk came from (its citation kind). */
export const JAWAF_ORIGIN_KINDS = ["page", "file", "qa", "note", "fact"] as const
export type JawafOriginKind = (typeof JAWAF_ORIGIN_KINDS)[number]

/**
 * Row jobs (jawaf_job.kind). `map` and `eval` run as jobs only under JOBS_RUNNER=workflow (packages/jawaf/src/jobs).
 * `call_review` = boli-chat's review of one saved voice call (source_id = the call id).
 */
export const JAWAF_JOB_KINDS = ["read", "file", "draft", "reindex", "map", "eval", "call_review"] as const
export type JawafJobKind = (typeof JAWAF_JOB_KINDS)[number]
export const JAWAF_JOB_STATUSES = ["queued", "running", "done", "failed", "cancelled"] as const
export type JawafJobStatus = (typeof JAWAF_JOB_STATUSES)[number]

export const JAWAF_CONTACT_STATUSES = ["new", "contacted", "converted", "not_interested"] as const
export type JawafContactStatus = (typeof JAWAF_CONTACT_STATUSES)[number]
export const JAWAF_CONTACT_STATUS_LABELS: Record<JawafContactStatus, string> = {
    new: "New",
    contacted: "Contacted",
    /** Stored as `converted` / `not_interested`; shown as Won / Lost (owner, 2026-12-03). */
    converted: "Won",
    not_interested: "Lost",
}
export const JAWAF_INTENTS = ["high", "medium", "low"] as const
export type JawafIntent = (typeof JAWAF_INTENTS)[number]

export const JAWAF_CUSTOM_FIELD_TYPES = ["text", "select", "number", "date"] as const
export type JawafCustomFieldType = (typeof JAWAF_CUSTOM_FIELD_TYPES)[number]
export const JAWAF_BUILTIN_FIELDS = ["name", "phone", "email", "interest", "preferredTime"] as const
export type JawafBuiltinField = (typeof JAWAF_BUILTIN_FIELDS)[number]

export const JAWAF_THEMES = ["light", "dark", "system"] as const
export type JawafTheme = (typeof JAWAF_THEMES)[number]
export const JAWAF_SECTION_TYPES = ["rich_text", "gallery", "links", "hours_map"] as const
export type JawafSectionType = (typeof JAWAF_SECTION_TYPES)[number]

/** Public page path: app.bolihq.com/j/<slug>. Lower-case letters, digits and single hyphens, 3-40 characters. */
export const JAWAF_SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$/
/** Slugs nobody may take (routes, brand words). */
export const JAWAF_RESERVED_SLUGS = [
    "admin", "api", "app", "boli", "bolihq", "jawaf", "kura", "help", "support", "login", "signin", "signup", "settings",
    "new", "demo", "test", "www", "static", "assets", "about", "contact", "terms", "privacy", "billing",
] as const

/** The fixed not-found replies, in the visitor's script (the UI adds the contact card under it). */
export const JAWAF_NOT_FOUND: Record<JawafScript, string> = {
    english: "I could not find that in our information. Leave your name and number and we will get back to you.",
    romanized: "Yo kura hamro jankari ma bhetina. Tapai ko naam ra number chodnuhos, hami samparka garchhau.",
    devanagari: "यो कुरा हाम्रो जानकारीमा भेटिएन। तपाईंको नाम र नम्बर छोड्नुहोस्, हामी सम्पर्क गर्छौं।",
    mixed: "Yo kura hamro jankari ma bhetina. Leave your name and number and we will get back to you.",
}

/**
 * The busy note, in the visitor's script: Boli's model (or the embedding server) did not answer - NOT a knowledge gap,
 * so it never says the business does not know (owner, 2026-12-21). The UI adds the leave-your-number card under it.
 */
export const JAWAF_BUSY: Record<JawafScript, string> = {
    english: "We cannot answer right now. Leave your name and number and we will get back to you.",
    romanized: "Ahile hami jawaf dina sakdainau. Tapai ko naam ra number chodnuhos, hami samparka garchhau.",
    devanagari: "अहिले हामी जवाफ दिन सक्दैनौं। तपाईंको नाम र नम्बर छोड्नुहोस्, हामी सम्पर्क गर्छौं।",
    mixed: "Ahile hami jawaf dina sakdainau. Leave your name and number and we will get back to you.",
}
