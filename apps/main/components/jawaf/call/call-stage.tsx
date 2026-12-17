"use client"

import * as React from "react"
import { Check, CircleAlert, Mic, MicOff, Phone, PhoneCall, PhoneMissed, PhoneOff, WifiOff } from "lucide-react"
import { Button } from "@repo/ui/components/ui/button"
import { InlineLoader } from "@repo/ui/components/ui/inline-loader"
import { ScrollArea } from "@repo/ui/components/ui/scroll-area"
import { AppLink } from "@repo/ui/components/app-link"
import { cn } from "@repo/ui/lib/utils"
import type { JawafCallSource } from "@repo/boli/jawaf"
import { browserCallDeps } from "./call-browser"
import { CallController } from "./call-controller"
import { announcement, IDLE, IN_CALL, RING_SECONDS, type Caption, type CallState, type MicProblem } from "./call-machine"

/**
 * A voice call to a Jawaf bot, drawn for any container (the Playground's sheet; "Call us" on the public page and in
 * the widget, components/jawaf/public/call-us.tsx). The agent speaks AS the business: the screen names the business, never "the agent". One frame for every
 * state, so nothing jumps while the call is on: the dial on top, what to do now (or the words as they are said) in the
 * middle, the buttons at the bottom. Mic problems and "not ready" reasons are designed states with a way out.
 *
 * Free of dashboard imports: `mode` says who is calling; `callHref` (practice) turns the saved call into a link.
 */
export interface CallStageProps {
    botId: string
    businessName: string
    source: JawafCallSource
    /** `practice` = the owner trying their own bot; `visitor` = a customer on the public page or widget. */
    mode: "practice" | "visitor"
    /** Where the saved call can be seen (practice): `${conversations}?call=<callId>`. */
    callHref?: (callId: string) => string
    /** Shown when the bot has Voice off (practice): where to turn it on. */
    settingsHref?: string
    onClose: () => void
    /** True while the phone is in use, so the container can refuse to close. */
    onInCallChange?: (inCall: boolean) => void
}

export function CallStage(props: CallStageProps) {
    const { botId, source } = props
    const [controller, setController] = React.useState<CallController | null>(null)
    React.useEffect(() => {
        const call = new CallController(browserCallDeps({ botId, source }))
        setController(call)
        call.start()
        // Closing the tab hangs up and frees the microphone; leaving the page does the same on unmount.
        window.addEventListener("pagehide", call.hangUp)
        return () => {
            window.removeEventListener("pagehide", call.hangUp)
            call.dispose()
        }
    }, [botId, source])
    return controller ? <Stage call={controller} {...props} /> : <StageFrame businessName={props.businessName} />
}

/** The first frame, before the controller exists: the same shape, so nothing jumps. */
function StageFrame({ businessName }: { businessName: string }) {
    return (
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center gap-3 px-6 py-10 text-center">
            <span className="grid size-20 place-items-center rounded-full bg-neutral-100 text-neutral-500 dark:bg-neutral-800 dark:text-neutral-400 [&_svg]:size-7"><Phone /></span>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">Calling {businessName}</p>
        </div>
    )
}

function Stage({ call, businessName, mode, callHref, settingsHref, onClose, onInCallChange }: CallStageProps & { call: CallController }) {
    const state = React.useSyncExternalStore(call.subscribe, call.getState, () => IDLE)
    const inCall = IN_CALL.has(state.phase)
    const idle = state.phase === "idle"
    const name = state.businessName ?? businessName

    const inCallRef = React.useRef(onInCallChange)
    inCallRef.current = onInCallChange
    React.useEffect(() => { inCallRef.current?.(inCall) }, [inCall])

    // Hanging up before the microphone was given is simply "never mind".
    const started = React.useRef(false)
    React.useEffect(() => {
        if (!idle) started.current = true
        else if (started.current) onClose()
    }, [idle, onClose])

    // The buttons change under the finger: a double press on "Hang up" must not land on "Call again".
    const changedAt = React.useRef(0)
    React.useEffect(() => { changedAt.current = performance.now() }, [state.phase])
    const settle = (e: React.MouseEvent) => {
        if (performance.now() - changedAt.current < 350) { e.preventDefault(); e.stopPropagation() }
    }

    // M mutes, as on every call screen.
    const live = state.phase === "live"
    React.useEffect(() => {
        if (!live) return
        const onKey = (e: KeyboardEvent) => {
            if (e.key.toLowerCase() !== "m" || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
            const t = e.target
            if (t instanceof HTMLElement && (t.isContentEditable || ["INPUT", "TEXTAREA"].includes(t.tagName))) return
            e.preventDefault()
            call.toggleMute()
        }
        window.addEventListener("keydown", onKey)
        return () => window.removeEventListener("keydown", onKey)
    }, [live, call])

    return (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <p className="sr-only" role="status" aria-live="polite">{announcement(state)}</p>
            <div className="flex shrink-0 items-center justify-center px-4 pb-4 pt-6"><Dial state={state} call={call} name={name} /></div>
            <div className="mx-4 flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden rounded-2xl border border-neutral-200 bg-white dark:border-neutral-800 dark:bg-neutral-900">
                <Middle state={state} call={call} name={name} mode={mode} />
            </div>
            <div onClickCapture={settle} className="flex min-h-24 shrink-0 items-center justify-center px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4">
                <Controls key={state.phase} state={state} call={call} onClose={onClose} callHref={callHref} settingsHref={mode === "practice" ? settingsHref : undefined} />
            </div>
        </div>
    )
}

// -- The dial: what the phone is doing, as a picture --

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`

/** 154 -> "2m 34s". */
function formatDuration(seconds: number): string {
    const m = Math.floor(seconds / 60)
    return m ? `${m}m ${String(seconds % 60).padStart(2, "0")}s` : `${seconds}s`
}

function useSeconds(since: number | null, running: boolean): number {
    const [now, setNow] = React.useState(() => Date.now())
    React.useEffect(() => {
        if (!running) return
        setNow(Date.now())
        const t = window.setInterval(() => setNow(Date.now()), 250)
        return () => window.clearInterval(t)
    }, [running, since])
    return since === null ? 0 : Math.max(0, Math.floor((now - since) / 1000))
}

function Dial({ state, call, name }: { state: CallState; call: CallController; name: string }) {
    const { phase } = state
    const live = phase === "live"
    const seconds = useSeconds(state.since, phase === "ringing" || live)
    const halo = React.useRef<HTMLSpanElement>(null)

    // The voice's loudness goes straight to the halo, about 30 times a second, without React. It falls back by itself.
    React.useEffect(() => {
        if (!live) return
        let level = 0
        let frame = 0
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches
        call.onLevel = (l) => { level = Math.max(l, level * 0.8) }
        const draw = () => {
            level *= 0.92
            if (halo.current) halo.current.style.transform = `scale(${1 + (reduce ? 0 : level) * 0.45})`
            frame = requestAnimationFrame(draw)
        }
        frame = requestAnimationFrame(draw)
        return () => { cancelAnimationFrame(frame); call.onLevel = null }
    }, [live, call])

    const [icon, main, sub]: [React.ReactNode, string, string] =
        phase === "ringing" ? [<PhoneCall key="i" />, name, `Ringing ${Math.min(RING_SECONDS, seconds)}s`]
            : phase === "connecting" ? [<PhoneCall key="i" />, name, "Picking up"]
                : live ? [<Mic key="i" />, name, clock(seconds)]
                    : phase === "ended" ? (state.endedBy === "missed"
                        ? [<PhoneMissed key="i" />, "No answer", "You hung up first"]
                        : [<PhoneOff key="i" />, formatDuration(state.seconds), "Call finished"])
                        : phase === "lost" ? [<WifiOff key="i" />, state.seconds ? formatDuration(state.seconds) : "No line", "Cut off"]
                            : phase === "refused" ? [<MicOff key="i" />, "No microphone", "The call did not start"]
                                : phase === "unavailable" ? [<PhoneOff key="i" />, "No call", "Not started"]
                                    : [<Phone key="i" />, name, phase === "asking" ? "Waiting for the microphone" : "Getting the line ready"]
    const on = phase === "ringing" || phase === "connecting" || live
    return (
        <div aria-hidden className="flex min-w-0 flex-col items-center text-center">
            <span className="relative grid size-20 place-items-center">
                {live ? <span ref={halo} className="absolute inset-0 rounded-full bg-boli-sky-soft transition-transform duration-75 motion-reduce:transition-none" /> : null}
                {phase === "ringing" || phase === "connecting" ? <span className="absolute inset-0 animate-ping rounded-full bg-boli-sky/30 motion-reduce:animate-none" /> : null}
                <span className={cn(
                    "relative grid size-20 place-items-center rounded-full [&_svg]:size-7",
                    on ? "bg-boli-sky text-white dark:bg-boli-sky-dark dark:text-neutral-950" : "bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300",
                )}>{icon}</span>
            </span>
            <span className="mt-4 max-w-full truncate font-serif text-2xl tabular-nums text-neutral-900 dark:text-white">{main}</span>
            <span className="mt-0.5 text-xs tabular-nums text-neutral-600 dark:text-neutral-400">{sub}</span>
        </div>
    )
}

// -- What to do now, and what was said --

const MIC_HELP: Record<MicProblem, { title: string; body: string; steps?: string[] }> = {
    denied: {
        title: "The microphone is blocked", body: "Your browser is set to refuse it for this site. To allow it:",
        steps: ["Press the icon just left of the web address.", "Set Microphone to Allow.", "Come back here and press Try again."],
    },
    missing: { title: "No microphone found", body: "Plug one in, or turn on your headset, then try again." },
    busy: { title: "The microphone did not start", body: "Another app may be using it. Close that app, then try again." },
    unsupported: { title: "This browser cannot make calls", body: "Open this page in the latest Chrome, Edge or Safari." },
}

function words(s: CallState, name: string, mode: CallStageProps["mode"]): { title: string; body: string; steps?: string[] } {
    switch (s.phase) {
        case "refused": return MIC_HELP[s.micProblem ?? "busy"]
        case "ringing": return { title: `Calling ${name}`, body: "It picks up in a moment. Speak in Nepali, English or both." }
        case "connecting": return {
            title: `${name} is picking up`,
            body: mode === "practice" ? "Talk as your customers would. It answers only from the facts you approved." : "Ask what you would ask on the phone.",
        }
        case "ended": return s.endedBy === "missed"
            ? { title: "You hung up before an answer", body: "Call again when you are ready." }
            : { title: "Call finished", body: "Nothing was said on this call." }
        case "lost": return { title: s.seconds ? "The call was cut off" : "Nobody picked up", body: s.message ?? "The connection dropped. Check your internet, then call again." }
        case "unavailable": return s.unavailable === "other_call"
            ? { title: "A call is already open", body: "It is in another tab or window. Hang up there first." }
            : s.unavailable === "not_set_up" ? { title: "Calls are not ready yet", body: s.message ?? "Voice is not set up for this bot." }
                : { title: "The call could not start", body: s.message ?? "Try again in a moment." }
        case "asking": return { title: "Allow the microphone", body: "You talk out loud, so your browser asks to use the microphone. It is on only while you are on the call." }
        default: return { title: `Calling ${name}`, body: "Getting the line ready." }
    }
}

function Middle({ state, call, name, mode }: { state: CallState; call: CallController; name: string; mode: CallStageProps["mode"] }) {
    const over = state.phase === "ended" || state.phase === "lost"
    const talk = state.phase === "live" || (over && state.captions.length > 0)
    if (talk) {
        return (
            <>
                <Captions captions={state.captions} live={state.phase === "live"} name={name} />
                <div className="shrink-0 border-t border-neutral-200 px-4 py-3 dark:border-neutral-800">{over ? <Outcome state={state} call={call} name={name} mode={mode} /> : <Speaking state={state} name={name} />}</div>
            </>
        )
    }
    const { title, body, steps } = words(state, name, mode)
    return (
        <ScrollArea key={state.phase} orientation="vertical" className="min-h-0 min-w-0 flex-1">
            <div className="px-5 py-5 duration-200 animate-in fade-in motion-reduce:animate-none">
                <p className="text-base font-semibold text-neutral-900 dark:text-white">{title}</p>
                <p className="mt-1.5 text-pretty text-sm leading-6 text-neutral-600 dark:text-neutral-400">{body}</p>
                {steps ? (
                    <ol className="mt-3 flex flex-col gap-2 text-sm leading-6 text-neutral-800 dark:text-neutral-200">
                        {steps.map((step, i) => <li key={step} className="flex gap-3"><span className="tabular-nums text-neutral-500 dark:text-neutral-400">{i + 1}</span>{step}</li>)}
                    </ol>
                ) : null}
                {over ? <div className="mt-5 border-t border-neutral-200 pt-4 dark:border-neutral-800"><Outcome state={state} call={call} name={name} mode={mode} /></div> : null}
            </div>
        </ScrollArea>
    )
}

/** Follows the newest line, unless the person has scrolled up to read. */
function Captions({ captions, live, name }: { captions: Caption[]; live: boolean; name: string }) {
    const viewport = React.useRef<HTMLDivElement>(null)
    const following = React.useRef(true)
    React.useEffect(() => {
        const el = viewport.current
        if (!el) return
        const onScroll = () => { following.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80 }
        el.addEventListener("scroll", onScroll, { passive: true })
        return () => el.removeEventListener("scroll", onScroll)
    }, [])
    React.useEffect(() => {
        if (following.current) viewport.current?.scrollTo({ top: viewport.current.scrollHeight })
    }, [captions])
    return (
        <ScrollArea orientation="vertical" viewportRef={viewport} className="min-h-0 min-w-0 flex-1">
            {captions.length ? (
                <ol aria-label="What was said" className="flex min-w-0 flex-col px-4 py-4">
                    {captions.map((c, i) => {
                        const caller = c.role === "caller"
                        const turn = captions[i - 1]?.role !== c.role
                        return (
                            <li key={c.id} className={cn("flex min-w-0 max-w-[88%] flex-col duration-200 animate-in fade-in slide-in-from-bottom-1 motion-reduce:animate-none", caller ? "items-end self-end" : "items-start", turn ? "mt-3 first:mt-0" : "mt-1")}>
                                {turn ? <span className="mb-1 max-w-full truncate px-1 text-xs text-neutral-600 dark:text-neutral-400">{caller ? "You" : name}</span> : null}
                                <span className={cn("rounded-2xl px-3.5 py-2 text-sm leading-6 [overflow-wrap:anywhere]", caller ? "bg-neutral-900 text-white dark:bg-white dark:text-neutral-900" : "bg-neutral-100 text-neutral-900 dark:bg-neutral-800 dark:text-neutral-100")}>{c.text}</span>
                            </li>
                        )
                    })}
                </ol>
            ) : live ? <p className="px-5 py-5 text-sm leading-6 text-neutral-600 dark:text-neutral-400">What you both say shows up here.</p> : null}
        </ScrollArea>
    )
}

function Speaking({ state, name }: { state: CallState; name: string }) {
    const [dot, text] = state.offline ? ["bg-neutral-400", "No internet. Waiting for it to come back."]
        : state.speaker === "agent" ? ["bg-boli-sky", `${name} is speaking`]
            : state.muted ? ["bg-neutral-400", `You are muted. ${name} cannot hear you.`]
                : ["bg-boli-sky", `${name} is listening`]
    return <p className="flex min-w-0 items-center gap-2.5 text-sm text-neutral-800 dark:text-neutral-200"><span className={cn("h-1.5 w-1.5 shrink-0 rounded-full", dot)} /><span className="truncate">{text}</span></p>
}

/**
 * Where the call went. Says only what has happened. A visitor is not told about saving (the business keeps the call,
 * not them): a short thank-you, and a quiet way to send it again if it did not reach the business.
 */
function Outcome({ state, call, name, mode }: { state: CallState; call: CallController; name: string; mode: CallStageProps["mode"] }) {
    const { status } = state.save
    const cut = state.phase === "lost" && state.captions.length > 0
    if (status === "none") return null
    if (mode === "visitor") {
        return (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2" aria-live="polite">
                <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium leading-6 text-neutral-900 dark:text-white">Thank you for calling {name}.</p>
                    {status === "failed"
                        ? <p className="text-xs leading-5 text-neutral-600 dark:text-neutral-400">Your call has not reached {name} yet.</p>
                        : cut ? <p className="text-xs leading-5 text-neutral-600 dark:text-neutral-400">The line dropped. Call again if you were not finished.</p> : null}
                </div>
                {status === "failed" ? <Button type="button" size="sm" variant="outline" onClick={call.saveAgain} className="cursor-pointer">Send again</Button> : null}
            </div>
        )
    }
    if (status === "failed") {
        return (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <p className="flex min-w-0 flex-1 items-start gap-2.5 text-sm leading-6 text-neutral-800 dark:text-neutral-200"><CircleAlert aria-hidden className="mt-1 h-4 w-4 shrink-0" />This call is not saved yet.</p>
                <Button type="button" size="sm" variant="outline" onClick={call.saveAgain} className="cursor-pointer">Save again</Button>
            </div>
        )
    }
    return (
        <div className="flex items-start gap-3" aria-live="polite">
            <span className="flex h-6 w-4 shrink-0 items-center justify-center">{status === "saved" ? <Check aria-hidden className="h-4 w-4 text-boli-sky-ink" /> : <InlineLoader size={14} label="Saving the call" />}</span>
            <div className="min-w-0">
                <p className="text-sm font-medium leading-6 text-neutral-900 dark:text-white">{status === "saved" ? "Call saved" : "Saving the call"}</p>
                {cut ? <p className="text-xs leading-5 text-neutral-600 dark:text-neutral-400">{state.message ?? "The connection dropped."} What was said until then is kept.</p> : null}
            </div>
        </div>
    )
}

// -- Buttons --

/** A phone's own button: round, with its name under it. */
function RoundButton({ label, tone, pressed, onClick, children }: { label: string; tone: "end" | "plain" | "on"; pressed?: boolean; onClick: () => void; children: React.ReactNode }) {
    return (
        <div className="flex w-20 flex-col items-center gap-2">
            <Button type="button" variant={tone === "plain" ? "outline" : "default"} aria-label={label} aria-pressed={pressed} onClick={onClick} data-sheet-cancel={tone === "end" ? "" : undefined}
                className={cn("h-14 w-14 cursor-pointer rounded-full p-0 [&_svg]:size-5", tone === "on" && "bg-boli-sky text-white hover:bg-boli-sky/90 dark:bg-boli-sky-dark dark:text-neutral-950")}>{children}</Button>
            <span aria-hidden className="text-xs text-neutral-600 dark:text-neutral-400">{label}</span>
        </div>
    )
}

function Controls({ state, call, onClose, callHref, settingsHref }: { state: CallState; call: CallController; onClose: () => void; callHref?: (callId: string) => string; settingsHref?: string }) {
    const { phase } = state
    const hangUp = <RoundButton label="Hang up" tone="end" onClick={call.hangUp}><PhoneOff /></RoundButton>
    const close = (label = "Close") => <Button type="button" variant="outline" onClick={onClose} className="cursor-pointer">{label}</Button>
    const again = (label: string) => <Button type="button" onClick={call.start} className="cursor-pointer">{label}</Button>
    const row = "flex flex-wrap items-center justify-center gap-2"

    switch (phase) {
        case "ringing": case "connecting": return hangUp
        case "live": return (
            <div className="flex gap-6">
                <RoundButton label={state.muted ? "Unmute" : "Mute"} tone={state.muted ? "on" : "plain"} pressed={state.muted} onClick={call.toggleMute}>{state.muted ? <MicOff /> : <Mic />}</RoundButton>
                {hangUp}
            </div>
        )
        case "refused": return <div className={row}>{state.micProblem === "unsupported" ? null : again("Try again")}{close()}</div>
        case "unavailable": return (
            <div className={row}>
                {state.unavailable === "not_set_up"
                    ? (settingsHref ? <Button asChild className="cursor-pointer"><AppLink href={settingsHref}>Open voice settings</AppLink></Button> : null)
                    : again("Try again")}
                {close()}
            </div>
        )
        case "ended": case "lost": {
            const callId = state.setup?.callId
            const seeIt = callHref && callId && state.save.status === "saved" && state.endedBy !== "missed"
            return (
                <div className={row}>
                    {seeIt ? <Button asChild className="cursor-pointer"><AppLink href={callHref(callId)}>See this call</AppLink></Button> : null}
                    <Button type="button" variant={seeIt ? "outline" : "default"} onClick={call.start} className="cursor-pointer">Call again</Button>
                    {close()}
                </div>
            )
        }
        default: return <Button type="button" variant="outline" onClick={call.hangUp} className="cursor-pointer">Cancel</Button>
    }
}
