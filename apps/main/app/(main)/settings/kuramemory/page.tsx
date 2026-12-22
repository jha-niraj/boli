import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { kuraMemoryData } from "@/lib/ai/memory"
import { ROUTES } from "@/lib/navigation"
import { getSession } from "@/lib/session"
import { getCurrentWorkspaceFor } from "@/lib/workspace"
import { KuraMemoryView } from "./kura-memory-view"

export const metadata: Metadata = { title: "Kura memory" }

export default async function KuraMemoryPage() {
    const session = await getSession()
    if (!session) redirect(`${ROUTES.signIn}?stale=1&returnTo=${ROUTES.settingsKuraMemory}`)
    const workspace = await getCurrentWorkspaceFor(session.user.id)
    const data = await kuraMemoryData({ userId: session.user.id, workspace })
    return <KuraMemoryView initial={data} />
}
