import { z } from "zod"
import { normaliseSite, WIDGET_SITES_MAX } from "@/lib/jawaf/widget-sites"

/**
 * Share > Website: the websites allowed to show the chat bubble. Browser-safe (the editor checks an entry before it
 * saves; the action checks again). Each entry becomes a host ("example.com"); duplicates collapse.
 */
export const jawafWidgetSitesSchema = z
    .array(z.string().trim().min(1).max(300), { error: "Send the websites as a list." })
    .max(WIDGET_SITES_MAX, `Add at most ${WIDGET_SITES_MAX} websites.`)
    .transform((list, ctx) => {
        const out: string[] = []
        for (const raw of list) {
            const site = normaliseSite(raw)
            if (!site) {
                ctx.addIssue({ code: "custom", message: `"${raw.slice(0, 60)}" is not a website address. Write it like example.com.` })
                return z.NEVER
            }
            if (!out.includes(site)) out.push(site)
        }
        return out
    })
