import type { FaqItem } from "@repo/brand/editorial-faq"
import { BOLI_CHAT } from "@repo/boli"

/** Questions a business asks first, shared by the landing and /enterprise. Plain answers; nothing we cannot do yet is stated as done. */
export const BUSINESS_FAQ: FaqItem[] = [
    {
        q: "What does a model of our own mean?",
        a: "We start from an open model, tune it on examples of your work, and run that copy for you alone. No other business uses it, and your data trains nobody else's.",
    },
    {
        q: "Why not just use ChatGPT?",
        a: "For general questions, do. A model of your own makes sense when the same job comes up hundreds of times a day, when the messages are in Romanized Nepali, or when your data should not leave a place you control.",
    },
    {
        q: "Have you done this for other businesses?",
        a: `We are taking on the first ones now. What runs today is our shared model, ${BOLI_CHAT.id}, its API, and Jawaf in pilot. Early businesses work with us directly and shape how this is built.`,
    },
    {
        q: "Do we need our own technical team?",
        a: "Not to start. You need someone who knows the work and can tell a right answer from a wrong one. If you want the model inside your own software, your developer connects it through the API.",
    },
    {
        q: "How much data do we need?",
        a: "It depends on the job, and we tell you before you pay for anything. Bring what you have: past messages, bills or forms, with what your team did with each one.",
    },
]
