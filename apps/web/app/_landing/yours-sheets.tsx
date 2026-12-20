import { ArrowDown, Check, Headset, Lock, UserCheck, X } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { DISPLAY } from "@repo/brand/type"
import { BOLI_CHAT } from "@repo/boli"
import { ModelChip } from "@/components/public/business/deploy-options"

/*
 * The four sheets of one business's file, for "tune it, deploy it, keep it running" (yours.tsx). The example is a
 * finance company sorting complaints (owner, 2026-12-21: "some serious example"): the words are Romanized Nepali, a
 * wrong answer matters, and the data should stay inside. A drawing of how we work together, on paper - NOT in the app's
 * browser frame, because the app has no such screen. "Namuna" means sample; no accuracy figure appears anywhere,
 * because none has been measured.
 */
export type StepId = "learn" | "tune" | "deploy" | "run"

export const STEPS: readonly { id: StepId; title: string; line: string; you: string; we: string; sheet: string }[] = [
    {
        id: "learn",
        title: "Learn the job",
        line: "One job, done the way your best person does it.",
        you: "Past examples, with the right answer for each",
        we: "A clear test the model has to pass",
        sheet: "The job: four customer complaints, each marked with the team it belongs to and whether it is urgent",
    },
    {
        id: "tune",
        title: "Tune an open model",
        line: "We train it on your examples, then try it on ones it has never seen.",
        you: "Someone who can tell right from wrong",
        we: "Every answer, with every mistake marked",
        sheet: "Before and after tuning: three complaints, with one still wrong and going back into the tuning",
    },
    {
        id: "deploy",
        title: "Deploy it where you choose",
        line: "On Boli, in your cloud account, or on a server in your building. Your software calls it through one API.",
        you: "The place, and who may reach it",
        we: "Setup, testing and the connection to your tools",
        sheet: "The deployment: the service desk, the model and the staff check all inside the company's own building",
    },
    {
        id: "run",
        title: "Keep it running",
        line: "Work changes, so the model is checked, tuned again and updated. The last version stays ready.",
        you: "A few minutes checking what it was unsure about",
        we: "Updates, a record of every answer, and a way back",
        sheet: "This week: the version that is live, the one kept ready, and a record of what the model decided",
    },
]

export function Sheet({ step, className }: { step: StepId; className?: string }) {
    const info = STEPS.find((s) => s.id === step) ?? STEPS[0]!
    return (
        <div role="img" aria-label={`An example file for a finance company. ${info.sheet}`} className={cn("flex min-w-0 flex-col rounded-[22px] border border-boli-ink/10 bg-white p-5 sm:p-8", className)}>
            <div className="flex min-w-0 items-baseline justify-between gap-3 border-b border-boli-line pb-4">
                <span className="min-w-0 truncate text-xl text-boli-ink sm:text-2xl" style={DISPLAY.card}>
                    Namuna Finance
                </span>
                <span className="shrink-0 text-xs text-boli-muted">Example</span>
            </div>
            <div className="flex min-w-0 flex-1 flex-col pt-5">
                {step === "learn" ? <Learn /> : step === "tune" ? <Tune /> : step === "deploy" ? <Deploy /> : <Run />}
            </div>
        </div>
    )
}

function Heading({ title, note }: { title: string; note: string }) {
    return (
        <div className="mb-4 min-w-0">
            <p className="text-base font-semibold text-boli-ink">{title}</p>
            <p className="text-sm text-boli-muted">{note}</p>
        </div>
    )
}

const COMPLAINTS: readonly { text: string; team: string; urgent?: boolean }[] = [
    { text: "ATM bata paisa aayena, tara khata bata katyo", team: "Cards", urgent: true },
    { text: "maile nagareko transaction dekhiyo", team: "Fraud", urgent: true },
    { text: "loan ko kista ek hapta pachi tirna milcha?", team: "Loans" },
    { text: "मोबाइल बैंकिङको पासवर्ड बिर्सिएँ", team: "Digital support" },
]

function Learn() {
    return (
        <>
            <Heading title="The job: get each complaint to the right team" note="Past complaints, marked by the people who handled them." />
            <div className="divide-y divide-boli-line border-y border-boli-line">
                {COMPLAINTS.map((m) => (
                    <div key={m.text} className="flex min-w-0 flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
                        <span className="min-w-0 text-[15px] text-boli-ink">{m.text}</span>
                        <span className="flex shrink-0 items-center gap-1.5">
                            {m.urgent ? <span className="rounded-full bg-boli-ink px-2.5 py-1 text-xs text-white">Urgent</span> : null}
                            <span className="rounded-full bg-boli-sky-soft px-2.5 py-1 text-xs text-boli-sky-ink">{m.team}</span>
                        </span>
                    </div>
                ))}
            </div>
            <p className="mt-auto pt-4 text-sm text-boli-muted">Ready when it sorts new complaints as well as the team does.</p>
        </>
    )
}

const TESTED: readonly { text: string; before: string; after: string; want?: string }[] = [
    { text: "ATM bata paisa aayena, tara khata bata katyo", before: "General question", after: "Cards, urgent" },
    { text: "maile nagareko transaction dekhiyo", before: "Digital support", after: "Fraud, urgent" },
    { text: "jamani basne manche hataunu paryo", before: "General question", after: "Digital support", want: "Loans" },
]

function Tune() {
    return (
        <>
            <Heading title="The same complaint, before and after" note={`Starting from ${BOLI_CHAT.label}, an open model under ${BOLI_CHAT.licence}.`} />
            <div className="divide-y divide-boli-line border-y border-boli-line">
                {TESTED.map((m) => (
                    <div key={m.text} className="min-w-0 py-3.5">
                        <p className="text-[15px] text-boli-ink">{m.text}</p>
                        <div className="mt-2 grid grid-cols-2 gap-3 text-sm">
                            <span className="min-w-0">
                                <span className="block text-xs text-boli-muted">Open model</span>
                                <span className="block text-boli-muted">{m.before}</span>
                            </span>
                            <span className="min-w-0">
                                <span className="block text-xs text-boli-muted">After tuning</span>
                                <span className="flex items-center gap-1.5 text-boli-ink">
                                    <span className={cn("inline-flex size-4 shrink-0 items-center justify-center rounded-full text-white", m.want ? "bg-boli-ink" : "bg-emerald-600")}>
                                        {m.want ? <X className="size-2.5" /> : <Check className="size-2.5" />}
                                    </span>
                                    {m.after}
                                </span>
                            </span>
                        </div>
                        {m.want ? <p className="mt-1.5 text-sm text-boli-sky-ink">Should be {m.want}. It goes back into the tuning.</p> : null}
                    </div>
                ))}
            </div>
        </>
    )
}

function Deploy() {
    const node = "flex w-full max-w-[290px] items-center gap-2.5 rounded-xl bg-white px-3.5 py-2.5 text-sm text-boli-ink ring-1 ring-boli-line"
    return (
        <>
            <Heading title="Running on their own server" note="Everything inside the line stays in their building." />
            <div className="grid flex-1 content-center justify-items-center gap-2.5 rounded-2xl border border-dashed border-boli-sky-ink/60 bg-boli-sky-wash/40 px-3 py-5">
                <span className={node}>
                    <Headset strokeWidth={1.6} className="size-4 shrink-0 text-boli-muted" /> Service desk software
                </span>
                <span className="flex items-center gap-1.5 text-xs text-boli-muted">
                    <ArrowDown strokeWidth={1.6} className="size-3.5" /> one API call for each complaint
                </span>
                <ModelChip label="Their tuned model" own />
                <span className="flex items-center gap-1.5 text-xs text-boli-muted">
                    <ArrowDown strokeWidth={1.6} className="size-3.5" /> a team, and whether it is urgent
                </span>
                <span className={node}>
                    <UserCheck strokeWidth={1.6} className="size-4 shrink-0 text-boli-muted" /> A person confirms and replies
                </span>
            </div>
            <p className="flex items-center gap-2 pt-4 text-sm text-boli-text">
                <Lock strokeWidth={1.6} className="size-4 shrink-0 text-boli-muted" /> Boli comes in only when they open the door.
            </p>
        </>
    )
}

const LOG: readonly { time: string; what: string; who: string }[] = [
    { time: "10:42", what: "Cards, urgent", who: "Confirmed by staff" },
    { time: "10:45", what: "Loans", who: "Confirmed by staff" },
    { time: "10:51", what: "Not sure", who: "Left for a person" },
]

function Run() {
    return (
        <>
            <Heading title="This week" note="What is live, and what the model decided." />
            <div className="divide-y divide-boli-line rounded-xl ring-1 ring-boli-line">
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-[15px]">
                    <span className="text-boli-ink">Version 3</span>
                    <span className="flex items-center gap-1.5 text-sm text-boli-ink">
                        <span className="size-1.5 rounded-full bg-emerald-600" /> Live
                    </span>
                </div>
                <div className="flex items-center justify-between gap-3 px-4 py-3 text-[15px]">
                    <span className="text-boli-muted">Version 2</span>
                    <span className="text-sm text-boli-muted">Kept, ready to switch back</span>
                </div>
            </div>
            <p className="mb-1.5 mt-5 text-sm text-boli-muted">Record of answers</p>
            <div className="divide-y divide-boli-line border-y border-boli-line">
                {LOG.map((l) => (
                    <div key={l.time} className="flex min-w-0 items-center gap-3 py-3 text-sm">
                        <span className="w-11 shrink-0 tabular-nums text-boli-muted">{l.time}</span>
                        <span className="min-w-0 flex-1 text-[15px] text-boli-ink">{l.what}</span>
                        <span className="shrink-0 text-boli-muted">{l.who}</span>
                    </div>
                ))}
            </div>
            <p className="mt-auto pt-4 text-sm text-boli-muted">What it was unsure about becomes the next round of examples.</p>
        </>
    )
}
