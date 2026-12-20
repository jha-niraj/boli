import { Band, SectionHead } from "@/components/public/section"
import { KeySteps } from "./key-steps"

/** The API in three steps, each with its own small screen that plays once as you reach it (key-steps.tsx). */
export function HowItWorks() {
    return (
        <Band id="how" tone="white" labelledBy="how-title">
            <SectionHead align="center" kicker="Start with the API" id="how-title" title="A key in a minute." second="Then it just answers." />
            <KeySteps className="mt-12 sm:mt-14" />
        </Band>
    )
}
