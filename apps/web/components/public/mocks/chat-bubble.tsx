import type { ReactNode } from "react"
import { cn } from "@repo/ui/lib/utils"

/**
 * One chat turn as a drawing (Kura, a Jawaf bubble, a step screen): the person's message on the right in ink, Boli's
 * answer on the left on the ground colour. A span grid, never a control. Put several in a `grid gap-3` parent.
 */
export function ChatBubble({ from = "boli", children, className }: { from?: "me" | "boli"; children: ReactNode; className?: string }) {
    return (
        <div
            className={cn(
                "min-w-0 max-w-[85%] break-words rounded-2xl px-4 py-2.5 text-left text-sm leading-6",
                from === "me" ? "justify-self-end rounded-br-md bg-boli-ink text-white" : "justify-self-start rounded-bl-md bg-boli-ground text-boli-ink ring-1 ring-boli-line",
                className,
            )}
        >
            {children}
        </div>
    )
}
