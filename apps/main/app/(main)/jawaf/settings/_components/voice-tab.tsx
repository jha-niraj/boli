"use client"

import * as React from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { Square, Volume2 } from "lucide-react"
import { AppLink } from "@repo/ui/components/app-link"
import { Button } from "@repo/ui/components/ui/button"
import { Label } from "@repo/ui/components/ui/label"
import { Progress } from "@repo/ui/components/ui/progress"
import { Select, SelectContent, SelectGroup, SelectItem, SelectLabel, SelectTrigger, SelectValue } from "@repo/ui/components/ui/select"
import { Switch } from "@repo/ui/components/ui/switch"
import { Textarea } from "@repo/ui/components/ui/textarea"
import { toast } from "@repo/ui/components/ui/toast"
import { cn } from "@repo/ui/lib/utils"
import { InlineLoader } from "@repo/brand/loaders/spinners"
import { JAWAF_VOICE_LANGUAGES, type JawafVoiceLanguage } from "@repo/boli/jawaf"
import { BULBUL_V3_DEFAULT_SPEAKER, BULBUL_V3_SPEAKERS } from "@repo/sarvamai/speakers"
import { getJawafVoiceSample, getJawafVoiceSettings, saveJawafVoiceSettings } from "@/actions/jawaf-voice-settings.action"
import { JAWAF_CARD, unwrap } from "@/components/jawaf/keys"
import { ROUTES } from "@/lib/navigation"
import { JAWAF_VOICE_GREETING_MAX } from "@/schemas/jawaf-voice-settings"
import type { JawafVoiceSettings } from "@/types/jawaf-settings"
import { SETTINGS_KEYS } from "./settings-keys"
import { VoiceTabSkeleton } from "./tab-skeletons"

const LANGUAGE: Record<JawafVoiceLanguage, { label: string; hint: string }> = {
    "ne-hi-voice": { label: "Nepali", hint: "Speaks Nepali in a Hindi voice - the closest Sarvam has today." },
    en: { label: "English", hint: "Speaks English with an Indian accent." },
}
const DEFAULT_SPEAKER = "default"
const DEFAULT_LABEL = BULBUL_V3_SPEAKERS.find((s) => s.id === BULBUL_V3_DEFAULT_SPEAKER)?.label ?? "Shubh"

interface Draft {
    voiceEnabled: boolean
    voiceLanguage: JawafVoiceLanguage
    voiceSpeaker: string
    voiceGreeting: string
}

const fromSettings = (s: JawafVoiceSettings): Draft => ({
    voiceEnabled: s.voiceEnabled,
    voiceLanguage: s.voiceLanguage,
    voiceSpeaker: s.voiceSpeaker ?? DEFAULT_SPEAKER,
    voiceGreeting: s.voiceGreeting ?? "",
})

function Section({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
    return (
        <section className={cn(JAWAF_CARD, "flex flex-col gap-4 p-4 sm:p-5")}>
            <div>
                <h2 className="text-base font-semibold text-neutral-900 dark:text-white">{title}</h2>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">{description}</p>
            </div>
            {children}
        </section>
    )
}

/**
 * Settings > Voice (plan/main/jawaf/jawaf-voice.md task 9): calls on / off, the voice language, the Bulbul speaker with
 * a "Hear it" sample, the greeting, and how much of the fact-sheet budget the approved knowledge takes. The next call
 * carries what is saved here (lib/jawaf/voice/setup.ts reads the bot when a call starts).
 */
export function VoiceTab({ botId, initial, canManage }: { botId: string; initial: JawafVoiceSettings | null; canManage: boolean }) {
    const queryClient = useQueryClient()
    const query = useQuery({
        queryKey: SETTINGS_KEYS.voice(botId),
        queryFn: async () => unwrap(await getJawafVoiceSettings(botId)),
        initialData: initial ?? undefined,
    })
    if (!query.data) {
        if (query.isError) return <p className="text-sm text-neutral-600 dark:text-neutral-400">The voice settings could not be loaded. Reload the page to try again.</p>
        return <VoiceTabSkeleton />
    }
    return <VoiceForm stored={query.data} canManage={canManage} onSaved={(s) => queryClient.setQueryData(SETTINGS_KEYS.voice(botId), s)} />
}

function VoiceForm({ stored, canManage, onSaved }: { stored: JawafVoiceSettings; canManage: boolean; onSaved: (s: JawafVoiceSettings) => void }) {
    const [d, setD] = React.useState<Draft>(() => fromSettings(stored))
    React.useEffect(() => { setD(fromSettings(stored)) }, [stored])
    const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((p) => ({ ...p, [k]: v }))
    const off = !canManage

    const save = useMutation({
        mutationFn: async () => unwrap(await saveJawafVoiceSettings({
            botId: stored.botId,
            voiceEnabled: d.voiceEnabled,
            voiceLanguage: d.voiceLanguage,
            voiceSpeaker: d.voiceSpeaker === DEFAULT_SPEAKER ? null : d.voiceSpeaker,
            voiceGreeting: d.voiceGreeting.trim() || null,
        }), "Your changes could not be saved."),
        onSuccess: (s) => { onSaved(s); toast.success("Saved") },
        onError: (e) => toast.error(e instanceof Error ? e.message : "Your changes could not be saved."),
    })
    const dirty = JSON.stringify({ ...d, voiceGreeting: d.voiceGreeting.trim() }) !== JSON.stringify(fromSettings(stored))

    const sheet = stored.factSheet
    const pct = sheet.budget > 0 ? Math.min(100, Math.round((sheet.bytes / sheet.budget) * 100)) : 0

    return (
        <form className="flex min-w-0 flex-col gap-4" onSubmit={(e) => { e.preventDefault(); if (dirty && !save.isPending) save.mutate() }}>
            <Section title="Voice calls" description="People talk to your bot out loud, and it answers from your approved knowledge.">
                <div className="flex min-w-0 items-center gap-3">
                    <div className="min-w-0 flex-1">
                        <Label htmlFor="voice-on" className="text-sm font-normal text-neutral-900 dark:text-white">Take calls</Label>
                        <p className="text-xs text-neutral-600 dark:text-neutral-400">Practice call in the Playground, and Call us on your public page and chat bubble.</p>
                    </div>
                    <Switch id="voice-on" checked={d.voiceEnabled} onCheckedChange={(v) => set("voiceEnabled", v)} disabled={off} />
                </div>
            </Section>

            <Section title="How it sounds" description="The language it speaks, the voice, and the first thing it says.">
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="voice-language">Language</Label>
                    <Select value={d.voiceLanguage} onValueChange={(v) => set("voiceLanguage", v as JawafVoiceLanguage)} disabled={off}>
                        <SelectTrigger id="voice-language" className="h-9 w-full cursor-pointer text-sm"><SelectValue /></SelectTrigger>
                        <SelectContent emptyMessage="No languages">
                            {JAWAF_VOICE_LANGUAGES.map((l) => <SelectItem key={l} value={l}>{LANGUAGE[l].label}</SelectItem>)}
                        </SelectContent>
                    </Select>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">{LANGUAGE[d.voiceLanguage].hint} Callers can speak Nepali either way.</p>
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="voice-speaker">Voice</Label>
                    <div className="flex min-w-0 items-center gap-2">
                        <Select value={d.voiceSpeaker} onValueChange={(v) => set("voiceSpeaker", v)} disabled={off}>
                            <SelectTrigger id="voice-speaker" className="h-9 min-w-0 flex-1 cursor-pointer text-sm"><SelectValue /></SelectTrigger>
                            <SelectContent emptyMessage="No voices" searchable searchPlaceholder="Find a voice">
                                <SelectItem value={DEFAULT_SPEAKER}>Default ({DEFAULT_LABEL})</SelectItem>
                                <SelectGroup>
                                    <SelectLabel>Women&apos;s voices</SelectLabel>
                                    {BULBUL_V3_SPEAKERS.filter((s) => s.gender === "female").map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                                </SelectGroup>
                                <SelectGroup>
                                    <SelectLabel>Men&apos;s voices</SelectLabel>
                                    {BULBUL_V3_SPEAKERS.filter((s) => s.gender === "male").map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        <HearIt botId={stored.botId} language={d.voiceLanguage} speaker={d.voiceSpeaker === DEFAULT_SPEAKER ? null : d.voiceSpeaker} disabled={off} />
                    </div>
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">Hear it plays the default greeting in this voice. Calls use the shared agent&apos;s voice for now; your choice is kept for when calls take a voice per business.</p>
                </div>
                <div className="flex flex-col gap-1.5">
                    <Label htmlFor="voice-greeting">Greeting</Label>
                    <Textarea
                        id="voice-greeting"
                        value={d.voiceGreeting}
                        onChange={(e) => set("voiceGreeting", e.target.value)}
                        maxLength={JAWAF_VOICE_GREETING_MAX}
                        rows={2}
                        disabled={off}
                        placeholder={stored.defaultGreetings[d.voiceLanguage]}
                        className="min-h-16 text-sm [field-sizing:content]"
                    />
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">
                        {d.voiceGreeting.length} / {JAWAF_VOICE_GREETING_MAX}. Leave it empty to use the one shown, with your business name.
                    </p>
                </div>
            </Section>

            <Section title="What the agent knows" description="Each call carries your approved facts and answers. A call can hold only so much.">
                <Progress
                    value={pct}
                    size="sm"
                    label={<span className="text-xs text-neutral-700 dark:text-neutral-300">{sheet.bytes.toLocaleString("en-IN")} of {sheet.budget.toLocaleString("en-IN")} bytes used</span>}
                    valueLabel={<span className="text-xs text-neutral-600 dark:text-neutral-400">{pct}%</span>}
                    indicatorClassName="bg-boli-sky"
                />
                {sheet.bytes === 0 ? (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">Nothing approved yet, so the agent can only take a message. Approve your facts first.</p>
                ) : sheet.truncated ? (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">Only some of your approved facts fit; the rest is taken as a message for the team to answer.</p>
                ) : (
                    <p className="text-xs text-neutral-600 dark:text-neutral-400">All your approved facts and answers fit.</p>
                )}
                <AppLink href={ROUTES.jawafKnowledge} className="w-fit text-xs text-boli-sky-ink underline-offset-2 hover:underline">Review your knowledge</AppLink>
            </Section>

            {canManage ? (
                <div className="flex items-center justify-end gap-2">
                    {dirty ? <Button type="button" variant="ghost" className="cursor-pointer" onClick={() => setD(fromSettings(stored))}>Discard changes</Button> : null}
                    <Button type="submit" className="cursor-pointer gap-2" disabled={!dirty || save.isPending}>
                        {save.isPending ? <InlineLoader size={14} label="Saving" /> : null} Save changes
                    </Button>
                </div>
            ) : null}
        </form>
    )
}

/** Plays the sample the server makes for this language and voice. Nothing is kept: the audio lives in this element only. */
function HearIt({ botId, language, speaker, disabled }: { botId: string; language: JawafVoiceLanguage; speaker: string | null; disabled: boolean }) {
    const audioRef = React.useRef<HTMLAudioElement | null>(null)
    const [playing, setPlaying] = React.useState(false)
    const stop = React.useCallback(() => {
        audioRef.current?.pause()
        audioRef.current = null
        setPlaying(false)
    }, [])
    React.useEffect(() => stop, [stop])
    // A different voice or language makes the old sample wrong.
    React.useEffect(() => { stop() }, [language, speaker, stop])

    const sample = useMutation({
        mutationFn: async () => unwrap(await getJawafVoiceSample({ botId, voiceLanguage: language, voiceSpeaker: speaker }), "The sample could not be made."),
        onSuccess: async (s) => {
            stop()
            const audio = new Audio(`data:${s.contentType};base64,${s.audioBase64}`)
            audioRef.current = audio
            audio.onended = () => { if (audioRef.current === audio) { audioRef.current = null; setPlaying(false) } }
            try {
                await audio.play()
                setPlaying(true)
            } catch {
                audioRef.current = null
                toast.error("The browser blocked the sound. Press Hear it again.")
            }
        },
        onError: (e) => toast.error(e instanceof Error ? e.message : "The sample could not be made."),
    })

    if (playing) {
        return (
            <Button type="button" variant="outline" className="h-9 shrink-0 cursor-pointer gap-1.5" onClick={stop}>
                <Square className="h-3.5 w-3.5" /> Stop
            </Button>
        )
    }
    return (
        <Button type="button" variant="outline" className="h-9 shrink-0 cursor-pointer gap-1.5" disabled={disabled || sample.isPending} onClick={() => sample.mutate()}>
            {sample.isPending ? <InlineLoader size={14} label="Making the sample" /> : <Volume2 className="h-3.5 w-3.5" />} Hear it
        </Button>
    )
}
