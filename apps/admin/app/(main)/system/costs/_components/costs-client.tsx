"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeftRight, BookOpen, Flame, Globe, Mic, PhoneCall, Plus, Receipt, ScanText, Tags, Wallet } from "lucide-react"
import { VENDOR_SERVICE_IDS, VENDOR_SERVICES, type VendorServiceId } from "@repo/billing/vendor-services"
import { CategoryBarChart, ChartPanel, TrendLineChart } from "@repo/ui/components/charts/panel-charts"
import { Page, type PageAction } from "@repo/ui/components/ui/page"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { StatBand } from "@repo/ui/components/ui/stat-band"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/components/ui/table"
import { useUrlTab } from "@repo/ui/hooks/use-url-tab"
import { TableCard } from "@/components/table-card"
import { BoliEmpty } from "@/components/empty/boli-empty"
import { dayLabel, fmtDate, fmtNumber } from "@/components/admin-format"
import { useAdminAccess } from "@/context/admin-access-context"
import { getCostsData } from "@/actions/costs.action"
import type { CostGroupRow, CostsData, CostServiceMonth } from "@/lib/costs-data"
import { FxSheet, PriceSheet, type FxDraft, type PriceDraft } from "./cost-sheets"
import { COST_TABS, COSTS_KEYS, FX_PAIR_LABEL, fmtMicro, fmtPriceMicro, fmtRate, microToInput, nepalDayOf, nepalToday, type CostTab } from "./costs-shared"
import { COSTS_DESCRIPTION, COSTS_TITLE, CostsSkeleton } from "./costs-skeleton"

const SERVICE_ICON: Record<VendorServiceId, React.ComponentType<{ className?: string }>> = {
    firecrawl: Flame,
    exa: Globe,
    sarvam_ocr: ScanText,
    sarvam_stt: Mic,
    sarvam_voice: PhoneCall,
}

function originalLine(m: { originalMicro: number; currency: string }): string {
    return m.currency === "NPR" ? "" : fmtMicro(m.originalMicro, m.currency)
}

/**
 * System > Costs (plan/repo/polish/jawaf-complete-round.md task G). Overview: Firecrawl's credits left, this month's
 * bill per service (NPR, with INR and the vendor's currency), cost per day, the services and every bot's share. Prices:
 * the price list and exchange rates with their history, edited in the keep-open right sheet (system write).
 */
export function CostsClient({ initial, initialTab }: { initial: CostsData; initialTab?: string | string[] }) {
    const { can } = useAdminAccess()
    const canWrite = can("system", "write")
    const [tab, setTab] = useUrlTab(COST_TABS, initialTab, "overview")
    const [priceSeed, setPriceSeed] = React.useState<PriceDraft | null>(null)
    const [fxSeed, setFxSeed] = React.useState<FxDraft | null>(null)
    const [priceOpen, setPriceOpen] = React.useState(false)
    const [fxOpen, setFxOpen] = React.useState(false)

    const query = useQuery({
        queryKey: COSTS_KEYS.data,
        initialData: initial,
        queryFn: async () => {
            const r = await getCostsData()
            if (!r.success) throw new Error(r.error ?? "Could not load the costs")
            return r.data
        },
    })
    if (!query.data) return <CostsSkeleton />
    const data = query.data

    const openPrice = (seed: Omit<PriceDraft, "key">, key: string) => {
        setFxOpen(false)
        setPriceSeed({ ...seed, key })
        setPriceOpen(true)
    }
    const openFx = (seed: Omit<FxDraft, "key">, key: string) => {
        setPriceOpen(false)
        setFxSeed({ ...seed, key })
        setFxOpen(true)
    }
    const newPrice = (service: VendorServiceId = "firecrawl") => {
        const now = data.services.find((s) => s.id === service)!.price
        openPrice({
            service, planName: now.planName, monthlyFee: microToInput(now.monthlyFeeMicro), includedUnits: String(now.includedUnits),
            extraPrice: microToInput(now.extraPriceMicro), extraPerUnits: String(now.extraPerUnits), effectiveFrom: nepalToday(), note: "",
        }, `new:${Date.now()}`)
    }
    const newRate = () => openFx({ pair: "USD_NPR", rate: fmtRate(data.fxNow.USD_NPR).replace(/,/g, ""), effectiveFrom: nepalToday(), note: "" }, `new:${Date.now()}`)

    const actions: PageAction[] = tab === "prices" && canWrite
        ? [
            { key: "price", label: "New price", icon: <Plus className="h-4 w-4" />, primary: true, onClick: () => newPrice(), keepSheetOpen: true },
            { key: "rate", label: "New rate", icon: <ArrowLeftRight className="h-4 w-4" />, variant: "outline", onClick: newRate, keepSheetOpen: true },
        ]
        : []

    return (
        <Page
            title={COSTS_TITLE}
            description={COSTS_DESCRIPTION}
            icon={<Receipt />}
            tabs={[
                { value: "overview", label: "Overview", icon: <Wallet /> },
                { value: "prices", label: "Prices", icon: <Tags /> },
            ]}
            tab={tab}
            onTabChange={(v) => setTab(v as CostTab)}
            actions={actions}
            body="page"
        >
            {tab === "overview" ? <Overview data={data} /> : (
                <Prices
                    data={data}
                    canWrite={canWrite}
                    onPrice={(row) => openPrice({
                        service: row.service, planName: row.planName, monthlyFee: microToInput(row.monthlyFeeMicro), includedUnits: String(row.includedUnits),
                        extraPrice: microToInput(row.extraPriceMicro), extraPerUnits: String(row.extraPerUnits), effectiveFrom: nepalDayOf(row.effectiveFrom), note: row.note ?? "",
                    }, row.id)}
                    onListPrice={(service) => newPrice(service)}
                    onFx={(row) => openFx({ pair: row.pair, rate: fmtRate(row.rateE6).replace(/,/g, ""), effectiveFrom: nepalDayOf(row.effectiveFrom), note: row.note ?? "" }, row.id)}
                />
            )}
            <PriceSheet seed={priceSeed} open={priceOpen} onOpenChange={setPriceOpen} onExitComplete={() => setPriceSeed(null)} />
            <FxSheet seed={fxSeed} open={fxOpen} onOpenChange={setFxOpen} onExitComplete={() => setFxSeed(null)} />
        </Page>
    )
}

// ─── Overview ────────────────────────────────────────────────────────────────────────────────────────────────────

function FirecrawlLine({ f }: { f: CostsData["firecrawl"] }) {
    let text: string
    if (f.state === "ok") {
        text = `Firecrawl credits left: ${fmtNumber(f.remaining)}${f.plan ? ` of ${fmtNumber(f.plan)}` : ""}${f.periodEnd ? `, until ${fmtDate(f.periodEnd)}` : ""} (Firecrawl's own count, about a minute behind)`
    } else if (f.state === "off") {
        text = "Firecrawl credits left: not set up here (FIRECRAWL_API_KEY is not set for the admin console)"
    } else {
        text = "Firecrawl credits left: could not read (Firecrawl did not answer in time). Reload to try again."
    }
    return <p className="min-w-0 truncate text-sm text-neutral-600 dark:text-neutral-400" title={text}>{text}</p>
}

function Overview({ data }: { data: CostsData }) {
    const [group, setGroup] = React.useState<"bot" | "workspace">("bot")
    const anyUse = data.services.some((s) => s.units > 0)
    return (
        <>
            <FirecrawlLine f={data.firecrawl} />
            <StatBand
                items={[
                    ...data.services.map((s) => ({
                        key: s.id,
                        icon: SERVICE_ICON[s.id],
                        label: `${s.label}, this month`,
                        value: fmtMicro(s.bill.nprMicro, "NPR"),
                        hint: [fmtMicro(s.bill.inrMicro, "INR"), originalLine(s.bill)].filter(Boolean).join(" / "),
                    })),
                    { key: "total", icon: Wallet, label: "All vendors, this month", value: fmtMicro(data.total.nprMicro, "NPR"), hint: fmtMicro(data.total.inrMicro, "INR") },
                ]}
            />
            <div className="grid gap-3 lg:grid-cols-2">
                <ChartPanel title="Usage cost per day" hint={`Last 30 days, NPR, ${fmtMicro(data.last30.nprMicro, "NPR")} in all`}>
                    <TrendLineChart
                        points={data.daily.map((d) => ({ label: dayLabel(d.day), value: Math.round(d.nprMicro / 10_000) / 100, note: fmtMicro(d.inrMicro, "INR") }))}
                        name="NPR"
                        emptyMessage="No metered vendor use in the last 30 days."
                    />
                </ChartPanel>
                <ChartPanel title="This month by service" hint="The bill so far, NPR">
                    <CategoryBarChart
                        bars={data.services.map((s) => ({ label: s.label, value: Math.round(s.bill.nprMicro / 10_000) / 100 }))}
                        name="NPR"
                        highlight="highest"
                        emptyMessage="Nothing billed this month."
                    />
                </ChartPanel>
            </div>

            <section className="flex min-w-0 flex-col gap-2">
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">Services this month</h2>
                <TableCard minWidth="min-w-[52rem]">
                    <Table scroller="parent">
                        <TableHeader sticky>
                            <TableRow>
                                <TableHead>Service</TableHead>
                                <TableHead>Plan</TableHead>
                                <TableHead className="text-right">Used</TableHead>
                                <TableHead className="text-right">NPR</TableHead>
                                <TableHead className="text-right">INR</TableHead>
                                <TableHead className="text-right">Vendor currency</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {data.services.map((s) => <ServiceRow key={s.id} s={s} />)}
                        </TableBody>
                    </Table>
                </TableCard>
            </section>

            <section className="flex min-w-0 flex-col gap-2">
                <div className="flex min-w-0 items-center justify-between gap-3">
                    <h2 className="min-w-0 truncate text-base font-semibold text-neutral-900 dark:text-white">
                        {group === "bot" ? "By bot this month" : "By workspace this month"}
                    </h2>
                    <Select value={group} onValueChange={(v) => setGroup(v as "bot" | "workspace")}>
                        <SelectTrigger size="sm" className="w-36 cursor-pointer rounded-xl" aria-label="Group by"><SelectValue /></SelectTrigger>
                        <SelectContent emptyMessage="Nothing to group by" align="end">
                            <SelectItem value="bot" className="cursor-pointer">By bot</SelectItem>
                            <SelectItem value="workspace" className="cursor-pointer">By workspace</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <GroupTable rows={group === "bot" ? data.byBot : byWorkspace(data.byBot)} group={group} anyUse={anyUse} />
            </section>
        </>
    )
}

function ServiceRow({ s }: { s: CostServiceMonth }) {
    const unit = s.units === 1 ? s.unit.one : s.unit.many
    return (
        <TableRow>
            <TableCell className="max-w-[18rem]">
                <p className="truncate font-medium text-neutral-900 dark:text-white">{s.label}</p>
                <p className="truncate text-xs text-neutral-600 dark:text-neutral-400" title={s.usedFor}>{s.usedFor}</p>
            </TableCell>
            <TableCell className="whitespace-nowrap">
                {s.price.planName}
                {!s.price.saved ? <span className="text-xs text-neutral-600 dark:text-neutral-400"> (list price, not saved)</span> : null}
            </TableCell>
            <TableCell className="whitespace-nowrap text-right tabular-nums">
                {fmtNumber(s.units)} {unit}
                {s.price.includedUnits > 0 ? <span className="block text-xs text-neutral-600 dark:text-neutral-400">of {fmtNumber(s.price.includedUnits)} included</span> : null}
            </TableCell>
            <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtMicro(s.bill.nprMicro, "NPR")}</TableCell>
            <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtMicro(s.bill.inrMicro, "INR")}</TableCell>
            <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtMicro(s.bill.originalMicro, s.bill.currency)}</TableCell>
        </TableRow>
    )
}

function byWorkspace(rows: CostGroupRow[]): CostGroupRow[] {
    const map = new Map<string, CostGroupRow>()
    for (const r of rows) {
        const key = r.workspaceId ?? "none"
        const g = map.get(key) ?? { key, botId: null, botName: null, workspaceId: r.workspaceId, workspaceName: r.workspaceName, units: {}, cost: { nprMicro: 0, inrMicro: 0 } }
        for (const id of VENDOR_SERVICE_IDS) if (r.units[id]) g.units[id] = (g.units[id] ?? 0) + r.units[id]!
        g.cost = { nprMicro: g.cost.nprMicro + r.cost.nprMicro, inrMicro: g.cost.inrMicro + r.cost.inrMicro }
        map.set(key, g)
    }
    return [...map.values()].sort((a, b) => b.cost.nprMicro - a.cost.nprMicro)
}

function GroupTable({ rows, group, anyUse }: { rows: CostGroupRow[]; group: "bot" | "workspace"; anyUse: boolean }) {
    const cols = (group === "bot" ? 2 : 1) + VENDOR_SERVICE_IDS.length + 2
    return (
        <TableCard minWidth="min-w-[56rem]">
            <Table scroller="parent">
                <TableHeader sticky>
                    <TableRow>
                        {group === "bot" ? <TableHead>Bot</TableHead> : null}
                        <TableHead>Workspace</TableHead>
                        {VENDOR_SERVICE_IDS.map((id) => (
                            <TableHead key={id} className="text-right">{VENDOR_SERVICES[id].label} ({VENDOR_SERVICES[id].unit.many})</TableHead>
                        ))}
                        <TableHead className="text-right">NPR</TableHead>
                        <TableHead className="text-right">INR</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {rows.length === 0 ? (
                        <TableRow>
                            <TableCell colSpan={cols} className="whitespace-normal">
                                <BoliEmpty kind="usage" compact title={anyUse ? "No use tied to a bot" : "No vendor use this month"}
                                    description="Each website read, file scan and voice question is counted here with its bot." />
                            </TableCell>
                        </TableRow>
                    ) : rows.map((r) => (
                        <TableRow key={r.key}>
                            {group === "bot" ? (
                                <TableCell className="max-w-[14rem]"><p className="truncate font-medium text-neutral-900 dark:text-white">{r.botName ?? (r.botId ? "Deleted bot" : "No bot")}</p></TableCell>
                            ) : null}
                            <TableCell className="max-w-[14rem]"><p className="truncate">{r.workspaceName ?? (r.workspaceId ? "Deleted workspace" : "No workspace")}</p></TableCell>
                            {VENDOR_SERVICE_IDS.map((id) => (
                                <TableCell key={id} className="text-right tabular-nums">{r.units[id] ? fmtNumber(r.units[id]!) : "-"}</TableCell>
                            ))}
                            <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtMicro(r.cost.nprMicro, "NPR")}</TableCell>
                            <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtMicro(r.cost.inrMicro, "INR")}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </TableCard>
    )
}

// ─── Prices ──────────────────────────────────────────────────────────────────────────────────────────────────────

function Prices({ data, canWrite, onPrice, onListPrice, onFx }: {
    data: CostsData
    canWrite: boolean
    onPrice: (row: CostsData["prices"][number]) => void
    onListPrice: (service: VendorServiceId) => void
    onFx: (row: CostsData["fx"][number]) => void
}) {
    const now = Date.now()
    // The row in force now per service (prices come newest first).
    const current = new Set<string>()
    for (const id of VENDOR_SERVICE_IDS) {
        const row = data.prices.find((p) => p.service === id && Date.parse(p.effectiveFrom) <= now)
        if (row) current.add(row.id)
    }
    const unsaved = data.services.filter((s) => !s.price.saved)
    const rowProps = (onOpen: () => void) => canWrite
        ? { onClick: onOpen, "data-sheet-keep-open": "", className: "cursor-pointer" }
        : {}
    const fxNewestFirst = [...data.fx].reverse()

    return (
        <>
            <StatBand
                items={[
                    { key: "usd-npr", icon: ArrowLeftRight, label: "USD to NPR", value: fmtRate(data.fxNow.USD_NPR) },
                    { key: "usd-inr", icon: ArrowLeftRight, label: "USD to INR", value: fmtRate(data.fxNow.USD_INR) },
                    { key: "inr-npr", icon: ArrowLeftRight, label: "INR to NPR", value: fmtRate(data.fxNow.INR_NPR) },
                    { key: "prices", icon: BookOpen, label: "Saved prices", value: fmtNumber(data.prices.length), hint: unsaved.length ? `${unsaved.length} on the list price` : "every service" },
                ]}
            />
            <section className="flex min-w-0 flex-col gap-2">
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">Prices</h2>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                    A use is priced with the row in force on its day. A plan with a fee shares the fee over its included units; extra units cost the extra price.
                    {canWrite ? " Press a row to correct it, or New price to add a change from a day on." : ""}
                </p>
                <TableCard minWidth="min-w-[58rem]">
                    <Table scroller="parent">
                        <TableHeader sticky>
                            <TableRow>
                                <TableHead>Service</TableHead>
                                <TableHead>Plan</TableHead>
                                <TableHead className="text-right">Monthly fee</TableHead>
                                <TableHead className="text-right">Included</TableHead>
                                <TableHead className="text-right">Extra</TableHead>
                                <TableHead>In force from</TableHead>
                                <TableHead>Note</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {unsaved.map((s) => (
                                <TableRow key={`list:${s.id}`} {...rowProps(() => onListPrice(s.id))}>
                                    <TableCell className="whitespace-nowrap font-medium text-neutral-900 dark:text-white">{s.label}</TableCell>
                                    <TableCell className="whitespace-nowrap">{s.price.planName}</TableCell>
                                    <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtPriceMicro(s.price.monthlyFeeMicro, s.currency)}</TableCell>
                                    <TableCell className="text-right tabular-nums">{fmtNumber(s.price.includedUnits)}</TableCell>
                                    <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtPriceMicro(s.price.extraPriceMicro, s.currency)} / {fmtNumber(s.price.extraPerUnits)}</TableCell>
                                    <TableCell className="whitespace-nowrap text-neutral-600 dark:text-neutral-400">List price, not saved</TableCell>
                                    <TableCell className="max-w-[16rem]"><p className="truncate text-neutral-600 dark:text-neutral-400">Run packages/db/scripts/costs.sql or save a price</p></TableCell>
                                </TableRow>
                            ))}
                            {data.prices.map((p) => (
                                <TableRow key={p.id} {...rowProps(() => onPrice(p))}>
                                    <TableCell className="whitespace-nowrap font-medium text-neutral-900 dark:text-white">{VENDOR_SERVICES[p.service].label}</TableCell>
                                    <TableCell className="whitespace-nowrap">{p.planName}</TableCell>
                                    <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtPriceMicro(p.monthlyFeeMicro, p.currency)}</TableCell>
                                    <TableCell className="text-right tabular-nums">{fmtNumber(p.includedUnits)}</TableCell>
                                    <TableCell className="whitespace-nowrap text-right tabular-nums">{fmtPriceMicro(p.extraPriceMicro, p.currency)} / {fmtNumber(p.extraPerUnits)}</TableCell>
                                    <TableCell className="whitespace-nowrap">
                                        {fmtDate(p.effectiveFrom)}
                                        <span className="text-xs text-neutral-600 dark:text-neutral-400">{current.has(p.id) ? " (in force)" : Date.parse(p.effectiveFrom) > now ? " (from then)" : " (earlier)"}</span>
                                    </TableCell>
                                    <TableCell className="max-w-[16rem]"><p className="truncate text-neutral-600 dark:text-neutral-400" title={p.note ?? undefined}>{p.note ?? "-"}</p></TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableCard>
            </section>

            <section className="flex min-w-0 flex-col gap-2">
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">Exchange rates</h2>
                <TableCard minWidth="min-w-[40rem]">
                    <Table scroller="parent">
                        <TableHeader sticky>
                            <TableRow>
                                <TableHead>Rate</TableHead>
                                <TableHead className="text-right">Value</TableHead>
                                <TableHead>In force from</TableHead>
                                <TableHead>Note</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {fxNewestFirst.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="whitespace-normal">
                                        <BoliEmpty kind="payments" compact title="No rates saved yet"
                                            description="Until one is saved, costs convert at USD 1 = NPR 142, USD 1 = INR 88.75 and INR 1 = NPR 1.60." />
                                    </TableCell>
                                </TableRow>
                            ) : fxNewestFirst.map((r) => (
                                <TableRow key={r.id} {...rowProps(() => onFx(r))}>
                                    <TableCell className="whitespace-nowrap font-medium text-neutral-900 dark:text-white">{FX_PAIR_LABEL[r.pair]}</TableCell>
                                    <TableCell className="text-right tabular-nums">{fmtRate(r.rateE6)}</TableCell>
                                    <TableCell className="whitespace-nowrap">{fmtDate(r.effectiveFrom)}</TableCell>
                                    <TableCell className="max-w-[16rem]"><p className="truncate text-neutral-600 dark:text-neutral-400" title={r.note ?? undefined}>{r.note ?? "-"}</p></TableCell>
                                </TableRow>
                            ))}
                        </TableBody>
                    </Table>
                </TableCard>
            </section>
        </>
    )
}
