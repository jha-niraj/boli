import type { Metadata } from "next"
import { requireAdminPage } from "@/lib/admin-session"
import { loadCostsData } from "@/lib/costs-data"
import { CostsClient } from "./_components/costs-client"

export const metadata: Metadata = { title: "Costs" }

/** System > Costs: what Boli pays Firecrawl and Sarvam this month, per day and per bot; `?tab=prices` edits the prices. */
export default async function CostsPage({ searchParams }: { searchParams: Promise<{ tab?: string | string[] }> }) {
    await requireAdminPage("system")
    const [initial, sp] = await Promise.all([loadCostsData(), searchParams])
    return <CostsClient initial={initial} initialTab={sp.tab} />
}
