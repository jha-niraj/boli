/**
 * What the person's words ask for, read WITHOUT a model call (plan/main/kura/kura-tools.md task 21), the way gurukulhq's
 * Saathi picks tools by keywords (apps/main/lib/ai/saathi/tool-select.ts there). Pure: the eval imports it.
 *
 * Why: boli-chat is a 4B model. Given tools and `tool_choice: auto` it often answers in text what a tool should do - it
 * says "OK, I will remember" without proposing the card, echoes "aaja kati booking cha?" back, or asks which booking
 * when the server can resolve "the first one". The eval (2026-12-22, 15 tools) had remember 0 of 4 and most misses of
 * this kind. When the words clearly ask for data or a change, the FIRST step requires a tool (llama-server honours
 * `tool_choice: "required"` with a grammar); later steps are free to answer. Nothing is ever written by this: a change
 * still only proposes a card.
 *
 * - `remember`: "remember", "yaad rakha", "याद राख", or "always / sadhai / सधैं" about how to reply to them. The first
 *   step offers ONLY the remember tool. A question about what was remembered ("k k yaad rakha bhaneko thiye?") is `act`.
 * - `act`: a thing Kura has a tool for (bookings, contacts, calls, drafts, facts, credits, payments, keys, prices, news,
 *   a link) together with a question word ("how many", "kati", "कति", "show", "dekhau") or a command ("add", "confirm",
 *   "gardeu", "रद्द", "थप").
 * - `free`: everything else (writing, translating, explaining, small talk) - `tool_choice: auto` as before.
 *
 * Devanagari has no `\b` in JavaScript regexes, so Devanagari words match without word boundaries.
 */

export type KuraIntent = 'remember' | 'act' | 'free'

const REMEMBER = /\b(remember|memori[sz]e|don'?t forget|from now on|yaad\s*rakh\w*|yad\s*rakh\w*|samjhi\s*rakh\w*|birsa?nu\s*hu?d\w*)\b|याद\s*राख|सम्झि\s*राख|नबिर्स/i
const ALWAYS = /\b(always|every\s*time|sadhai\w*|sadhain|hamesha)\b|सधैं|सधै|हमेशा|हमेसा/i
const ABOUT_ME = /\b(me|my|reply|replies|answer|call\s*me|malai|mero|jawaf|reply\s*gar\w*)\b|मलाई|मेरो|जवाफ/i
const RECALL = /\b(what|which|k\s*k|ke\s*ke|ke|kun|kun\s*kun)\b[^?]*\b(remember\w*|yaad|yad)\b|के\s*के\s*याद|के\s*याद|कुन\s*कुरा\s*याद/i

const THINGS = /\b(bookings?|appointments?|contacts?|leads?|calls?|conversations?|chats?|visitors?|drafts?|facts?|q\s*&?\s*a|questions?|pra?s(h)?na|answers?|follow[\s-]?ups?|knowledge|credits?|payments?|usage|spend\w*|kharcha|keys?|plan|bills?|billing|price|prices|rate|rates|news|live|link|qr|number|numbers?|sources?)\b|https?:\/\/|बुकिङ|सम्पर्क|कल|कुराकानी|ड्राफ्ट|तथ्य|प्रश्न|क्रेडिट|खर्च|भुक्तानी|मूल्य|दर|समाचार|नम्बर|लिंक/i
const ASK = /\b(how\s*many|how\s*much|who|which|list|show|open|find|search|look\s*up|what\s*did|did\s*we|any|kati|kasle|kasko|kun|dekhau\w*|dekhai\w*|khol\w*|khoj\w*|haru|cha\s*ki|chha\s*ki)\b|कति|कसले|कसको|कुन|देखाउ|खोल|खोज|हरू|छ\s*कि/i
/** "add that we are closed on Saturdays" / "...bhanne kura thapdeu" / "...भन्ने कुरा थप": a statement to add (eval c8). */
const STATEMENT = /\b(that\s+(we|our|the)|bhanne\s*kura|bhanera)\b|भन्ने\s*कुरा|भनेर/i
const DO = /\b(add|approve|confirm|cancel|mark|move|delete|discard|remove|note|update|change|reschedule|thap\w*|gardeu|garideu|gardinu\w*|garnu\s*hos|hatau\w*|rakhdeu|sardeu)\b|थप|रद्द|गरिदेउ|गर्देउ|गरिदिनु|हटाउ|सार्नु|सारिदेउ|स्वीकृत|पक्का\s*गर/i

/** The intent of what the person typed. A press (a card button) is not typed text: pass '' and it is `free`. */
export function kuraIntent(text: string): KuraIntent {
    const t = text.replace(/\s+/g, ' ').trim()
    if (!t) return 'free'
    if (RECALL.test(t)) return 'act'
    if (REMEMBER.test(t) || (ALWAYS.test(t) && ABOUT_ME.test(t))) return 'remember'
    if (/https?:\/\//i.test(t)) return 'act'
    if (THINGS.test(t) && (ASK.test(t) || DO.test(t))) return 'act'
    if (STATEMENT.test(t) && DO.test(t)) return 'act'
    return 'free'
}

/**
 * The day the person named, for the bookings read: the 4B model sometimes keeps the tool's default ("bholi ko booking
 * haru dekhau" came back as `day: today`, eval r3). Their own words win; null when they named none.
 */
export function saidBookingDay(text: string): 'today' | 'tomorrow' | '7d' | null {
    const t = text.toLowerCase()
    if (/\b(tomorrow|bholi|voli)\b|भोलि/.test(t)) return 'tomorrow'
    if (/\b(this\s*week|next\s*7\s*days|week|hapta|haptā)\b|हप्ता/.test(t)) return '7d'
    if (/\b(today|aaja|aja|aj)\b|आज/.test(t)) return 'today'
    return null
}

/** The person asked about phone calls ("कति कल आयो", "how many calls"): the conversations read keeps to the call channel (eval d1). */
export function saidCalls(text: string): boolean {
    return /\b(calls?|phone\s*calls?)\b|कल\s|कल$|कलहरू|कल\s*आ/i.test(text)
}

/**
 * A reply language the person asked Kura to keep ("Always reply to me in Romanized Nepali", saved as a memory). It wins
 * over the script guessed from each message: browser pass 2026-12-22, the saved preference lost to the per-turn
 * "their latest message is in English" line. The newest preference that names a language decides (`preferences` come newest first); null when none does.
 */
export function preferredReplyScript(preferences: string[]): 'romanized' | 'devanagari' | 'english' | null {
    for (const p of preferences) {
        const t = p.toLowerCase()
        if (!/\b(reply|replies|answer|write|respond|jawaf|lekh\w*|bol\w*)\b|जवाफ|लेख/.test(t)) continue
        if (/romani[sz]ed|latin\s*letters|roman\s*nepali|english\s*letters/.test(t)) return 'romanized'
        if (/devanagari|देवनागरी|नेपाली\s*लिपि|in\s*nepali\s*script/.test(t)) return 'devanagari'
        if (/\bin\s*english\b|\benglish\s*(only|ma)\b|अंग्रेजी/.test(t)) return 'english'
    }
    return null
}
