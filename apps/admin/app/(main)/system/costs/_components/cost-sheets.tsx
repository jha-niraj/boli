"use client"

import * as React from "react"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Save } from "lucide-react"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { VENDOR_SERVICE_IDS, VENDOR_SERVICES, unitCostMicro, type VendorServiceId } from "@repo/billing/vendor-services"
import { Button } from "@repo/ui/components/ui/button"
import { DatePicker } from "@repo/ui/components/ui/date-picker"
import { Input } from "@repo/ui/components/ui/input"
import { Label } from "@repo/ui/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { Textarea } from "@repo/ui/components/ui/textarea"
import { toast } from "@repo/ui/components/ui/toast"
import { SideSheet } from "@/components/side-sheet"
import { saveFxRate, saveVendorPrice } from "@/actions/costs.action"
import { COSTS_KEYS, FX_PAIR_LABEL, fmtPriceMicro } from "./costs-shared"

const DECIMAL = /^\d{1,9}(\.\d{1,6})?$/

function Field({ id, label, hint, children }: { id: string; label: string; hint?: string; children: React.ReactNode }) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5">
            <Label htmlFor={id}>{label}</Label>
            {children}
            {hint ? <p className="text-xs text-neutral-600 dark:text-neutral-400">{hint}</p> : null}
        </div>
    )
}

/** Same string arithmetic as the action: "0.005" -> 5000. NaN when not a number. */
function toMicro(value: string): number {
    if (!DECIMAL.test(value.trim())) return NaN
    const [whole = "0", frac = ""] = value.trim().split(".")
    return Number(whole) * 1_000_000 + Number(frac.padEnd(6, "0").slice(0, 6))
}

// ─── price ───────────────────────────────────────────────────────────────────────────────────────────────────────

export interface PriceDraft {
    /** Changes when a different row (or New price) opens the sheet, so the form resets to it. */
    key: string
    service: VendorServiceId
    planName: string
    monthlyFee: string
    includedUnits: string
    extraPrice: string
    extraPerUnits: string
    effectiveFrom: string
    note: string
}

/**
 * A vendor price, in force from a Nepal day. Saving the same service and day again corrects that row; a new day adds a
 * row (history). The keep-open right sheet: pressing another row swaps it.
 */
export function PriceSheet({ seed, open, onOpenChange, onExitComplete }: {
    seed: PriceDraft | null
    open: boolean
    onOpenChange: (open: boolean) => void
    onExitComplete: () => void
}) {
    const queryClient = useQueryClient()
    const [form, setForm] = React.useState<PriceDraft | null>(seed)
    const [seedKey, setSeedKey] = React.useState(seed?.key)
    if (seed && seed.key !== seedKey) {
        setSeedKey(seed.key)
        setForm(seed)
    }
    const set = (patch: Partial<PriceDraft>) => setForm((f) => (f ? { ...f, ...patch } : f))

    const def = form ? VENDOR_SERVICES[form.service] : null
    const fee = form ? toMicro(form.monthlyFee || "0") : NaN
    const extra = form ? toMicro(form.extraPrice || "0") : NaN
    const included = form ? Number(form.includedUnits || "0") : NaN
    const per = form ? Number(form.extraPerUnits || "1") : NaN
    const valid = !!form && !!def && form.planName.trim().length > 0 && Number.isFinite(fee) && Number.isFinite(extra)
        && Number.isInteger(included) && included >= 0 && Number.isInteger(per) && per >= 1 && (fee > 0 || extra > 0) && !!form.effectiveFrom
    const rate = valid && def ? unitCostMicro({ planName: "", monthlyFeeMicro: fee, includedUnits: included, extraPriceMicro: extra, extraPerUnits: per }, 1000) : null

    const save = useMutation({
        mutationFn: async () => {
            if (!form) return null
            const r = await saveVendorPrice({
                service: form.service, planName: form.planName, monthlyFee: form.monthlyFee || "0", includedUnits: included,
                extraPrice: form.extraPrice || "0", extraPerUnits: per, effectiveFrom: form.effectiveFrom, note: form.note || undefined,
            })
            if (!r.success) throw new Error(r.error ?? "The price could not be saved")
            return r.data
        },
        onSuccess: async (d) => {
            toast.success(d && d.repriced > 0 ? `Saved. ${d.repriced.toLocaleString("en-US")} earlier uses re-priced` : "Saved")
            await queryClient.invalidateQueries({ queryKey: COSTS_KEYS.all })
            onOpenChange(false)
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The price could not be saved"),
    })

    return (
        <SideSheet
            open={open}
            onOpenChange={onOpenChange}
            onExitComplete={() => { setForm(null); setSeedKey(undefined); onExitComplete() }}
            title={def ? `${def.label} price` : "Price"}
            description={def ? `${def.vendor} bills in ${def.currency}, per ${def.unit.one}` : undefined}
            onSubmit={() => { if (valid && !save.isPending) save.mutate() }}
            footer={
                <>
                    <Button type="button" variant="outline" className="cursor-pointer rounded-xl" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button type="submit" className="cursor-pointer gap-2 rounded-xl" disabled={!valid || save.isPending}>
                        {save.isPending ? <InlineLoader size={14} label="Saving" /> : <Save className="h-4 w-4" />} Save price
                    </Button>
                </>
            }
        >
            {form && def ? (
                <>
                    <Field id="price-service" label="Service">
                        <Select value={form.service} onValueChange={(v) => set({ service: v as VendorServiceId })}>
                            <SelectTrigger id="price-service" className="h-9 w-full cursor-pointer rounded-xl"><SelectValue /></SelectTrigger>
                            <SelectContent emptyMessage="No services">
                                {VENDOR_SERVICE_IDS.map((id) => <SelectItem key={id} value={id} className="cursor-pointer">{VENDOR_SERVICES[id].label}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field id="price-plan" label="Plan">
                        <Input id="price-plan" value={form.planName} maxLength={60} onChange={(e) => set({ planName: e.target.value })} placeholder="Hobby, Pay as you go" className="h-9 rounded-xl" />
                    </Field>
                    <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                        <Field id="price-fee" label={`Monthly fee (${def.currency})`} hint="0 when you pay only for what you use">
                            <Input id="price-fee" inputMode="decimal" value={form.monthlyFee} onChange={(e) => set({ monthlyFee: e.target.value.replace(/[^\d.]/g, "") })} className="h-9 rounded-xl" />
                        </Field>
                        <Field id="price-included" label={`${def.unit.many[0]!.toUpperCase()}${def.unit.many.slice(1)} included`} hint="0 when the fee includes none">
                            <Input id="price-included" inputMode="numeric" value={form.includedUnits} onChange={(e) => set({ includedUnits: e.target.value.replace(/\D/g, "") })} className="h-9 rounded-xl" />
                        </Field>
                        <Field id="price-extra" label={`Extra price (${def.currency})`}>
                            <Input id="price-extra" inputMode="decimal" value={form.extraPrice} onChange={(e) => set({ extraPrice: e.target.value.replace(/[^\d.]/g, "") })} className="h-9 rounded-xl" />
                        </Field>
                        <Field id="price-per" label={`For how many ${def.unit.many}`} hint={`USD 5 for 1000 credits: 5 and 1000`}>
                            <Input id="price-per" inputMode="numeric" value={form.extraPerUnits} onChange={(e) => set({ extraPerUnits: e.target.value.replace(/\D/g, "") })} className="h-9 rounded-xl" />
                        </Field>
                    </div>
                    <Field id="price-from" label="In force from" hint="A Nepal day. Uses from this day on are priced with it, until a later price.">
                        <DatePicker id="price-from" value={form.effectiveFrom} onChange={(v) => set({ effectiveFrom: v })} className="w-full rounded-xl" />
                    </Field>
                    <Field id="price-note" label="Note">
                        <Textarea id="price-note" value={form.note} maxLength={200} onChange={(e) => set({ note: e.target.value })} placeholder="Where the price came from" className="field-sizing-content min-h-16 rounded-xl text-sm" />
                    </Field>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                        {rate !== null
                            ? `1,000 ${def.unit.many} cost ${fmtPriceMicro(rate, def.currency)} at this price${included > 0 && fee > 0 ? " (the fee shared over the included units)" : ""}.`
                            : "Enter a monthly fee or a price for extra units."}
                    </p>
                </>
            ) : null}
        </SideSheet>
    )
}

// ─── exchange rate ───────────────────────────────────────────────────────────────────────────────────────────────

export interface FxDraft {
    key: string
    pair: "USD_NPR" | "USD_INR" | "INR_NPR"
    rate: string
    effectiveFrom: string
    note: string
}

/** An exchange rate, in force from a Nepal day (same day again corrects that row). */
export function FxSheet({ seed, open, onOpenChange, onExitComplete }: {
    seed: FxDraft | null
    open: boolean
    onOpenChange: (open: boolean) => void
    onExitComplete: () => void
}) {
    const queryClient = useQueryClient()
    const [form, setForm] = React.useState<FxDraft | null>(seed)
    const [seedKey, setSeedKey] = React.useState(seed?.key)
    if (seed && seed.key !== seedKey) {
        setSeedKey(seed.key)
        setForm(seed)
    }
    const set = (patch: Partial<FxDraft>) => setForm((f) => (f ? { ...f, ...patch } : f))
    const rate = form ? toMicro(form.rate) : NaN
    const valid = !!form && Number.isFinite(rate) && rate > 0 && !!form.effectiveFrom

    const save = useMutation({
        mutationFn: async () => {
            if (!form) return
            const r = await saveFxRate({ pair: form.pair, rate: form.rate, effectiveFrom: form.effectiveFrom, note: form.note || undefined })
            if (!r.success) throw new Error(r.error ?? "The rate could not be saved")
        },
        onSuccess: async () => {
            toast.success("Saved")
            await queryClient.invalidateQueries({ queryKey: COSTS_KEYS.all })
            onOpenChange(false)
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The rate could not be saved"),
    })

    const [base, quote] = (form?.pair ?? "USD_NPR").split("_")

    return (
        <SideSheet
            open={open}
            onOpenChange={onOpenChange}
            onExitComplete={() => { setForm(null); setSeedKey(undefined); onExitComplete() }}
            title="Exchange rate"
            description="How costs in USD and INR show in NPR and INR"
            onSubmit={() => { if (valid && !save.isPending) save.mutate() }}
            footer={
                <>
                    <Button type="button" variant="outline" className="cursor-pointer rounded-xl" onClick={() => onOpenChange(false)}>Cancel</Button>
                    <Button type="submit" className="cursor-pointer gap-2 rounded-xl" disabled={!valid || save.isPending}>
                        {save.isPending ? <InlineLoader size={14} label="Saving" /> : <Save className="h-4 w-4" />} Save rate
                    </Button>
                </>
            }
        >
            {form ? (
                <>
                    <Field id="fx-pair" label="Rate">
                        <Select value={form.pair} onValueChange={(v) => set({ pair: v as FxDraft["pair"] })}>
                            <SelectTrigger id="fx-pair" className="h-9 w-full cursor-pointer rounded-xl"><SelectValue /></SelectTrigger>
                            <SelectContent emptyMessage="No rates">
                                {(["USD_NPR", "USD_INR", "INR_NPR"] as const).map((p) => <SelectItem key={p} value={p} className="cursor-pointer">{FX_PAIR_LABEL[p]}</SelectItem>)}
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field id="fx-rate" label={`${quote} for 1 ${base}`}>
                        <Input id="fx-rate" inputMode="decimal" value={form.rate} onChange={(e) => set({ rate: e.target.value.replace(/[^\d.]/g, "") })} className="h-9 rounded-xl" />
                    </Field>
                    <Field id="fx-from" label="In force from" hint="A Nepal day. Days from this one on convert at this rate, until a later rate.">
                        <DatePicker id="fx-from" value={form.effectiveFrom} onChange={(v) => set({ effectiveFrom: v })} className="w-full rounded-xl" />
                    </Field>
                    <Field id="fx-note" label="Note">
                        <Textarea id="fx-note" value={form.note} maxLength={200} onChange={(e) => set({ note: e.target.value })} placeholder="Where the rate came from" className="field-sizing-content min-h-16 rounded-xl text-sm" />
                    </Field>
                </>
            ) : null}
        </SideSheet>
    )
}
