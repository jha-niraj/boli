import type { Metadata } from "next"
import { Page } from "@repo/ui/components/ui/page"
import { JawafNoBot } from "@/components/jawaf/no-bot"
import { ROUTES } from "@/lib/navigation"
import { toBotView } from "@/lib/jawaf/bots"
import { getJawafContext } from "@/lib/jawaf/current-bot"
import { readNotifyPrefs } from "@/lib/jawaf/notify-prefs"
import { jawafGuard } from "../_components/jawaf-guard"
import { JAWAF_PAGES } from "../_components/jawaf-pages"
import { readBookingSetup, readVoiceSettings, nepalToday } from "./_lib/settings-data"
import { SettingsView } from "./_components/settings-view"

export const metadata: Metadata = { title: "Settings - Jawaf" }

/**
 * /jawaf/settings - the current bot's settings in tabs synced to ?tab=: Bot, Contact fields, Voice, Bookings,
 * Notifications, Data. The bot and the person's notification choices are read here and seed the client queries; Voice
 * and Bookings are read here only when the page opens on that tab (their tabs read them when first shown otherwise).
 */
export default async function JawafSettingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { userId } = await jawafGuard(ROUTES.jawafSettings)
    const [ctx, sp] = await Promise.all([getJawafContext(userId), searchParams])
    const copy = JAWAF_PAGES.settings
    if (!ctx.bot) {
        return (
            <Page title={copy.title} description={copy.description} width="reading" body="page">
                <JawafNoBot what="Settings is where you change your bot's name, tone, the contact details it asks for and who gets told about new contacts." />
            </Page>
        )
    }
    const bot = ctx.bot
    const tab = typeof sp.tab === "string" ? sp.tab : ""
    const [notify, voice, bookings] = await Promise.all([
        readNotifyPrefs(userId, bot),
        tab === "voice" ? readVoiceSettings(bot) : null,
        tab === "bookings" ? readBookingSetup(bot) : null,
    ])
    return (
        <SettingsView
            key={bot.id}
            bot={toBotView(bot)}
            initialNotify={notify}
            initialVoice={voice}
            initialBookings={bookings}
            today={nepalToday()}
            initialTab={sp.tab}
            can={ctx.can}
        />
    )
}
