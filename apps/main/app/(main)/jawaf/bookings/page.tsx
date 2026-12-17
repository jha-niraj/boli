import type { Metadata } from "next"
import { CalendarDays } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { EmptyState } from "@repo/ui/components/ui/empty-state"
import { Page } from "@repo/ui/components/ui/page"
import { JawafNoBot } from "@/components/jawaf/no-bot"
import { getBooking } from "@/lib/jawaf/bookings/engine"
import { readBookingsPage } from "@/lib/jawaf/bookings/page-data"
import { getJawafContext } from "@/lib/jawaf/current-bot"
import { ROUTES } from "@/lib/navigation"
import { jawafGuard } from "../_components/jawaf-guard"
import { BOOKINGS_COPY, isBookingsTab } from "./_components/bookings-bits"
import { BookingsView } from "./_components/bookings-view"

export const metadata: Metadata = { title: "Bookings - Jawaf" }

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)

/**
 * /jawaf/bookings - times booked on calls (the voice agent's hold_booking) and by staff (plan/main/jawaf/jawaf-voice.md
 * task 10). `?tab=today|tomorrow|week|upcoming`, `?b=<id>` opens one booking. Read here, seeding the client query.
 * The sidebar item is always there; with bookings off the page says how to turn them on.
 */
export default async function JawafBookingsPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const { userId } = await jawafGuard(ROUTES.jawafBookings)
    const [ctx, sp] = await Promise.all([getJawafContext(userId), searchParams])
    if (!ctx.bot) {
        return (
            <Page title={BOOKINGS_COPY.title} description={BOOKINGS_COPY.description} body="page">
                <JawafNoBot what="Bookings are times your bot takes on calls, and times your team adds. Set up a bot, then turn bookings on in Settings." />
            </Page>
        )
    }
    if (!ctx.bot.bookingsEnabled) {
        return (
            <Page title={BOOKINGS_COPY.title} description={BOOKINGS_COPY.description} body="page">
                <EmptyState
                    icon={<CalendarDays />}
                    title="Bookings are off - turn them on in Settings"
                    description="Add your services, staff or rooms and opening hours. Then callers can book a time on a call, and your team can add bookings here."
                    action={
                        <Button asChild size="sm" className="cursor-pointer">
                            <AppLink href={`${ROUTES.jawafSettings}?tab=bookings`}>Open booking settings</AppLink>
                        </Button>
                    }
                />
            </Page>
        )
    }
    const tabParam = first(sp.tab)
    const tab = isBookingsTab(tabParam) ? tabParam : "today"
    const open = first(sp.b)?.trim().slice(0, 100) || null
    const [data, openRow] = await Promise.all([readBookingsPage(ctx.bot, tab), open ? getBooking(ctx.bot.workspaceId, ctx.bot.id, open) : null])
    return <BookingsView key={ctx.bot.id} botId={ctx.bot.id} initialData={data} openRow={openRow} canEdit={ctx.can.answer} />
}
