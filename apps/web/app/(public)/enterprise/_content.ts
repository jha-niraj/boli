import type { FaqItem } from "@repo/brand/editorial-faq"

/** The three lines of a quote. No figures until a machine per customer has been costed (owner, 2026-12-21). */
export const BILL: readonly { name: string; when: string; covers: string; moves: string }[] = [
    {
        name: "Setting it up",
        when: "Paid once",
        covers: "Going through your work with you, preparing the examples, tuning the model, testing it with your staff, and connecting it to the tools you use.",
        moves: "How many different jobs it does, and how ready your examples are.",
    },
    {
        name: "Keeping it running",
        when: "Every month",
        covers: "The machine the model runs on. If it runs in your cloud account or on your own server, you pay for that machine yourself and this line goes away.",
        moves: "The size of the model, and whether it must answer at any hour or only while you are open.",
    },
    {
        name: "Looking after it",
        when: "Every month",
        covers: "Checking its answers, fixing what it gets wrong, tuning it again when your work changes, and someone to call when it stops.",
        moves: "How often your work changes, and how quickly you need us to answer.",
    },
]

export const START: readonly { title: string; line: string }[] = [
    { title: "We talk", line: "You describe one job. We tell you whether a small model suits it, or whether something simpler would do." },
    { title: "We try it", line: "You give us a small set of examples. We show you what an open model gets right and wrong on them." },
    { title: "We quote", line: "The three lines, in rupees, with what the model must do before you call it ready." },
    { title: "We run it", line: "It starts beside your team, with a person checking, and takes on more as you trust it." },
]

/** From NRB's Artificial Intelligence Guidelines, December 2025: 5.3, 7.1, 7.3 and 8.3 (read at the source, 2026-12-21). */
export const BANK_POINTS: readonly string[] = [
    "A contract that covers data security, compliance and audit",
    "Approval from your board, and notice to the central bank, before you outsource",
    "A record of what the AI decided, kept for inspection",
    "Clear consent from customers, with a way to opt out",
]

export const PRICE_FAQ: FaqItem[] = [
    {
        q: "Is there a cheaper way to begin?",
        a: "Yes. Start on the shared model through the API, pay per token from credits, and see whether it helps. Move to a model of your own when the work is steady enough to need one.",
    },
    {
        q: "Can we pay in rupees, with an invoice?",
        a: "Quotes are in Nepali rupees and we invoice for each line. Tell us what your accounts team needs on it.",
    },
    {
        q: "What happens if we stop?",
        a: "The monthly lines end, and the tuned model and your data go with you. The base model is open, so another team can run it.",
    },
]
