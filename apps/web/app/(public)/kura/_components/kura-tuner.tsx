"use client"

import { useId, useMemo, useState } from "react"
import { ArrowRight, RotateCcw } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { Label } from "@repo/ui/components/ui/label"
import { Slider } from "@repo/ui/components/ui/slider"
import { Switch } from "@repo/ui/components/ui/switch"
import { Textarea } from "@repo/ui/components/ui/textarea"
import { cn } from "@repo/ui/lib/utils"
import { CodeTabs } from "@repo/brand/code-tabs"
import { PillButton } from "@repo/brand/pill-button"
import { KURA_DEFAULTS, KURA_LIMITS, type KuraSettings } from "@repo/boli"
import { buildSamples, type SampleLanguage } from "@repo/boli/code-samples"
import type { HlLine } from "@repo/boli/highlight"
import { KEYS_URL } from "@/lib/app-links"
import { ROUTES } from "@/lib/routes"
import { CARD_SHADOW } from "./card-shadow"

/*
 * /kura "Tune it, then take it into your code" (owner review, 2026-12-10: "make this setting editable so they can
 * update the code on the right and copy it"): the same settings Kura has - instructions, temperature, max tokens,
 * top-p, top-k, think - as real controls, and the code tabs rebuilt from them on every change, so Copy copies the call
 * you tuned. Defaults and ranges from @repo/boli (KURA_DEFAULTS / KURA_LIMITS), the code from buildSamples (the one
 * generator Kura's own Code tab uses). At the defaults the server's pre-highlighted code shows (no highlighter in the
 * browser); the first change loads the highlighter once, and the code shows plain for that moment, the same size.
 */

type NumericKey = "temperature" | "maxTokens" | "topP" | "topK"

const FIELDS: readonly { key: NumericKey; label: string; low: string; high: string }[] = [
    { key: "temperature", label: "Temperature", low: "Steady", high: "Varied" },
    { key: "maxTokens", label: "Max tokens", low: "Short", high: "Long, thinking included" },
    { key: "topP", label: "Top-p", low: "Narrow", high: "Wide" },
    { key: "topK", label: "Top-k", low: "Few words", high: "Many" },
]

const decimals = (step: number) => String(step).split(".")[1]?.length ?? 0

function clamp(key: NumericKey, n: number): number {
    const l = KURA_LIMITS[key]
    const stepped = Math.round(n / l.step) * l.step
    return Number(Math.min(l.max, Math.max(l.min, stepped)).toFixed(decimals(l.step)))
}

const same = (a: KuraSettings, b: KuraSettings) =>
    a.systemPrompt === b.systemPrompt && a.temperature === b.temperature && a.maxTokens === b.maxTokens && a.topP === b.topP && a.topK === b.topK && a.think === b.think

export function KuraTuner({ baseUrl, highlighted }: { baseUrl: string; highlighted: Partial<Record<SampleLanguage, HlLine[] | null>> }) {
    const [s, setS] = useState<KuraSettings>(KURA_DEFAULTS)
    const id = useId()
    const isDefault = same(s, KURA_DEFAULTS)
    const samples = useMemo(() => buildSamples({ baseUrl, settings: s }), [baseUrl, s])
    const set = <K extends keyof KuraSettings>(k: K, v: KuraSettings[K]) => setS((prev) => ({ ...prev, [k]: v }))

    return (
        // The settings card sets the row's height on lg; the code fills it and scrolls inside, so both end at the same bottom.
        <div className="mt-12 grid gap-4 sm:mt-14 lg:grid-cols-[minmax(0,4fr)_minmax(0,7fr)] lg:items-stretch lg:gap-6">
            <div data-reveal="1" className={cn("min-w-0 rounded-[22px] bg-white p-5 font-sans ring-1 ring-boli-line sm:p-6", CARD_SHADOW)}>
                <div className="flex min-h-8 items-center justify-between gap-3">
                    <p className="text-sm font-[450] text-boli-ink">Settings</p>
                    {isDefault ? (
                        <span className="text-xs text-boli-muted">Defaults - try changing one</span>
                    ) : (
                        <PillButton type="button" size="sm" variant="secondary" onClick={() => setS(KURA_DEFAULTS)} className="h-8">
                            <RotateCcw aria-hidden /> Reset
                        </PillButton>
                    )}
                </div>
                <div className="mt-4 grid gap-1.5">
                    <Label htmlFor={`${id}-prompt`} className="text-xs font-normal text-boli-muted">
                        Instructions
                    </Label>
                    <Textarea
                        id={`${id}-prompt`}
                        value={s.systemPrompt}
                        onChange={(e) => set("systemPrompt", e.target.value)}
                        rows={2}
                        className="max-h-28 min-h-16 resize-none rounded-2xl border-boli-line bg-boli-ground px-3 py-2 text-xs leading-5 text-boli-ink [field-sizing:content]"
                    />
                </div>
                <div className="mt-4 grid gap-3.5">
                    {FIELDS.map((f) => {
                        const l = KURA_LIMITS[f.key]
                        const v = s[f.key]
                        return (
                            <div key={f.key} className="grid gap-1">
                                <div className="flex items-baseline justify-between gap-2">
                                    <p id={`${id}-${f.key}`} className="text-xs text-boli-ink">
                                        {f.label}
                                    </p>
                                    <p className={cn("font-mono text-xs tabular-nums", v === KURA_DEFAULTS[f.key] ? "text-boli-muted" : "text-boli-sky-ink")}>
                                        {f.key === "maxTokens" ? v.toLocaleString("en-US") : v}
                                    </p>
                                </div>
                                <Slider
                                    aria-labelledby={`${id}-${f.key}`}
                                    thumbLabel={f.label}
                                    min={l.min}
                                    max={l.max}
                                    step={l.step}
                                    value={[v]}
                                    onValueChange={([n]) => n !== undefined && set(f.key, clamp(f.key, n))}
                                    className="[&_[data-slot=slider-range]]:bg-boli-sky [&_[data-slot=slider-thumb]]:border-boli-sky [&_[data-slot=slider-thumb]]:focus-visible:ring-boli-sky/25 [&_[data-slot=slider-track]]:bg-boli-ground [&_[data-slot=slider-track]]:ring-1 [&_[data-slot=slider-track]]:ring-boli-line"
                                />
                                <div className="flex justify-between gap-2 text-xs text-boli-muted">
                                    <span>{f.low}</span>
                                    <span className="truncate">{f.high}</span>
                                </div>
                            </div>
                        )
                    })}
                </div>
                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-boli-ground px-3 py-2.5 ring-1 ring-boli-line">
                    <Label htmlFor={`${id}-think`} className="grid cursor-pointer gap-0.5 font-normal">
                        <span className="text-xs text-boli-ink">Think first</span>
                        <span className="text-xs text-boli-muted">Reasons before answering; costs output tokens</span>
                    </Label>
                    <Switch id={`${id}-think`} checked={s.think} onCheckedChange={(c) => set("think", c)} className="cursor-pointer" />
                </div>
                <div className="mt-5 flex flex-wrap gap-2">
                    <PillButton asChild size="sm">
                        <a href={KEYS_URL}>
                            Get an API key <ArrowRight aria-hidden />
                        </a>
                    </PillButton>
                    <PillButton asChild size="sm" variant="secondary">
                        <AppLink href={ROUTES.doc("quickstart")}>Quickstart</AppLink>
                    </PillButton>
                </div>
            </div>
            {/* lg: the code is absolute inside its cell, so only the settings card sizes the row. */}
            <div data-reveal="2" className="min-w-0 lg:relative">
                <CodeTabs
                    samples={samples}
                    highlighted={isDefault ? highlighted : undefined}
                    defaultLanguage="python"
                    fill
                    className={cn("h-[22rem] min-w-0 rounded-[22px] sm:h-[26rem] lg:absolute lg:inset-0 lg:h-auto", CARD_SHADOW)}
                />
            </div>
        </div>
    )
}
