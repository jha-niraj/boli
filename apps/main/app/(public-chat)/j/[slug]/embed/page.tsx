import type { Metadata } from "next"
import { cookies, headers } from "next/headers"
import { notFound } from "next/navigation"
import { loadPublicBot, loadPublicBotRow, readVisitorId, restoreConversation, VISITOR_COOKIE } from "@/lib/jawaf/public"
import { parseHostOrigin, siteAllowed, widgetSites } from "@/lib/jawaf/widget-sites"
import { BusinessCard } from "@/components/jawaf/public/business-card"
import { PublicChat } from "@/components/jawaf/public/public-chat"
import { JawafThemeRoot } from "@/components/jawaf/public/theme-root"

/**
 * /j/<slug>/embed - the website chat bubble's panel (plan/repo/polish/jawaf-complete-round.md task I2), loaded in an
 * iframe by /j/<slug>/api/widget.js with `?h=<the website's origin>`. Security, all on the server:
 * - middleware.ts sends `Content-Security-Policy: frame-ancestors <h>`, so only that website can frame this page (no
 *   X-Frame-Options on this path, next.config.js);
 * - here `h` must be on the bot's allowed sites (Share > Website), and a Referer, when the browser sends one, must be
 *   that same website - otherwise the page shows one plain sentence and no chat;
 * - every question re-checks `h` (the public route, src "widget").
 * The 404 for an unknown or draft bot comes from the [slug] layout.
 */

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<{ h?: string | string[] }> }

export const metadata: Metadata = { robots: { index: false, follow: false } }

function Notice({ title, line }: { title: string; line: string }) {
    return (
        <div className="flex h-dvh flex-col items-center justify-center gap-1 bg-boli-ground px-6 text-center">
            <p className="text-sm font-medium text-neutral-900">{title}</p>
            <p className="text-xs text-neutral-600">{line}</p>
        </div>
    )
}

export default async function JawafEmbedPage({ params, searchParams }: Props) {
    const [{ slug }, sp, jar, hdrs] = await Promise.all([params, searchParams, cookies(), headers()])
    const row = await loadPublicBotRow(slug)
    if (!row) notFound()

    const host = parseHostOrigin(Array.isArray(sp.h) ? sp.h[0] : sp.h)
    const referer = hdrs.get("referer")
    let refererOk = true
    if (referer && host) {
        try {
            refererOk = new URL(referer).origin === host.origin
        } catch {
            refererOk = false
        }
    }
    if (!host || !refererOk || !siteAllowed(widgetSites(row), host.origin)) {
        return <Notice title="This chat is not set up for this website" line="The owner can add this website in Jawaf > Share > Website." />
    }
    if (row.paused) {
        return <Notice title="This assistant is paused" line={`${row.name} is not taking questions here right now. Please contact the business directly.`} />
    }

    const [bot, restore] = await Promise.all([loadPublicBot(slug), restoreConversation(row, readVisitorId(jar.get(VISITOR_COOKIE)?.value))])
    if (!bot) notFound()
    // Voice on: "Call us" inside the panel (task 11 of plan/main/jawaf/jawaf-voice.md). widget.js gives the iframe
    // allow="microphone"; the call's cookie is the partitioned visitor cookie set by the call setup.
    const call = row.voiceEnabled ? { botId: row.id, source: "widget" as const } : null
    return (
        <JawafThemeRoot theme={bot.theme} accent={bot.accent} accentInk={bot.accentInk} className="h-dvh min-h-0 overflow-hidden">
            <PublicChat bot={bot} restore={restore} src="widget" variant="embed" host={host.origin} card={<BusinessCard bot={bot} />} call={call} />
        </JawafThemeRoot>
    )
}
