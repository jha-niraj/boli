import type { ReactNode } from "react"

/**
 * A how-it-works step with its own small screen (owner pick, 2026-12-10): the drawing on a soft panel, then the number,
 * a title and one line. It is an `<li>`: put three in an `<ol className="grid gap-3 md:grid-cols-3">`.
 */
export function StepCard({ n, title, line, reveal, children }: { n: number; title: string; line: ReactNode; reveal?: string; children: ReactNode }) {
    return (
        <li data-reveal={reveal} className="flex min-w-0 flex-col rounded-[22px] bg-boli-sand p-3 ring-1 ring-boli-ink/[0.05]">
            <div aria-hidden className="flex h-[150px] min-w-0 items-center justify-center rounded-[16px] bg-boli-ground/70 px-3 ring-1 ring-boli-line">
                {children}
            </div>
            <div className="px-2 pb-2 pt-4">
                <span aria-hidden className="inline-flex size-6 items-center justify-center rounded-full bg-boli-ink text-xs text-white">
                    {n}
                </span>
                <h3 className="mt-2 text-[15px] font-semibold text-boli-ink">
                    <span className="sr-only">Step {n}: </span>
                    {title}
                </h3>
                <p className="mt-1 text-sm leading-6 text-boli-text">{line}</p>
            </div>
        </li>
    )
}
