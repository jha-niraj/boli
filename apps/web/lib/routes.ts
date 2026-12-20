/**
 * Routes on THIS site (every in-site link is built from these, never a guessed URL). Page URLs carry no hyphens. Links
 * into the app (sign-in, Kura, keys, billing) are absolute and live in ./app-links.ts.
 */
export const ROUTES = {
    landing: "/",
    about: "/about",
    contact: "/contact",
    /** /contact with a topic picked (a CONTACT_TOPICS value, e.g. "Enterprise"). */
    contactAbout: (topic: string) => `/contact?topic=${encodeURIComponent(topic)}`,
    docs: "/docs",
    doc: (slug: string) => `/docs/${slug}`,
    terms: "/terms",
    privacy: "/privacy",
    /** Public prices and packs; paying happens in the app's Billing (lib/app-links.ts BILLING_URL). */
    pricing: "/pricing",
    /** How we deploy a model for one business and what is on the bill (plan/web/site/business-story.md). */
    enterprise: "/enterprise",
    /** The products index, and each product's own page at the top level (owner, 2026-11-25: bolihq.com/jawaf, /kura). */
    products: "/products",
    kura: "/kura",
    jawaf: "/jawaf",
    /** Jawaf's section on the landing page. */
    jawafSection: "/#jawaf",
    /** The contact form with the Jawaf pilot topic picked. */
    jawafPilot: "/contact?topic=Jawaf",
    /** The roadmap on About (Kagaj, Swar and what comes after). */
    aboutRoadmap: "/about#roadmap",
    faq: "/#faq",
    blog: "/blog",
    post: (slug: string) => `/blog/${slug}`,
    /** The blog index with a category tab picked (a BLOG_CATEGORIES value). */
    blogCategory: (category: string) => `/blog?category=${encodeURIComponent(category)}`,
    /** Topic hubs (content/topics.ts). Content URLs are marketing URLs and may carry hyphens, like post slugs. */
    blogTopics: "/blog/topics",
    blogTopic: (id: string) => `/blog/topics/${id}`,
    /** RSS 2.0 feeds (published entries only). */
    blogRss: "/blog/rss.xml",
    changelogRss: "/changelog/rss.xml",
    guides: "/guides",
    guide: (slug: string) => `/guides/${slug}`,
    changelog: "/changelog",
    models: "/models",
    /** One model's page (marketing URLs may carry the model id's hyphen, AGENTS.md section 8). */
    model: (id: string) => `/models/${id}`,
    modelsRoadmap: "/models#roadmap",
    llms: "/llms.txt",
    llmsFull: "/llms-full.txt",
} as const

/** Docs pages. Slugs carry no hyphens. apps/main links to them through its lib/web-links.ts (DocSlug). */
export const DOCS_PAGES = [
    { slug: "quickstart", title: "Quickstart" },
    { slug: "authentication", title: "Authentication and errors" },
    { slug: "chatcompletions", title: "Chat completions" },
    { slug: "models", title: "Models, pricing and limits" },
] as const
