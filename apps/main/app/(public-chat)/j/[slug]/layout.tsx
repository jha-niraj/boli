import type { ReactNode } from "react"
import { notFound } from "next/navigation"
import { loadPublicBotRow } from "@/lib/jawaf/public"

/**
 * The 404 for /j/<slug> and /j/<slug>/poster lives HERE, above `loading.tsx` (next-fixes 19). A page under a loading
 * boundary streams: the 200 status and the skeleton are sent before the page runs, so a `notFound()` in the page
 * still answered HTTP 200. The layout renders before that boundary, so its `notFound()` sets a real 404. The read is
 * React-cached, so the page below reuses it (one query per request). The api/ route handlers check the bot themselves.
 */
export default async function JawafPublicLayout({ children, params }: { children: ReactNode; params: Promise<{ slug: string }> }) {
    const { slug } = await params
    if (!(await loadPublicBotRow(slug))) notFound()
    return children
}
