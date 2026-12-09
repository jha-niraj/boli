import type { ReactNode } from "react"
import { ArrowRight } from "lucide-react"
import { cn } from "@repo/ui/lib/utils"
import { ArtRoot } from "@repo/brand/art/art-root"
import { PixelCover, type CoverId } from "@repo/brand/art/covers/cover"
import { QuietBadge } from "@repo/brand/quiet-badge"
import { BOLI_CHAT, KURA, WELCOME_CREDITS } from "@repo/boli"
import { ROUTES } from "@/lib/routes"
import { entryHref, formatContentDate, latestPost } from "@/lib/content"
import { SIGNUP_URL } from "@/lib/app-links"
import { SiteLink } from "@/components/site-link"
import { NAV_GROUPS, navBadgeTone, type NavGroup, type NavGroupId } from "./links"
import { MegaMenu } from "./mega-menu"
import { MobileMenu } from "./mobile-menu"

/**
 * The public header: a Boli notch (owner pick "C", plan/web/site/site-redesign-hearagent.md task 1). A white bar hung
 * from the top edge, centred, with concave ears and 18px bottom corners and a soft shadow instead of a hairline, so it
 * reads over the landing hero's sky as well as the warm ground. md and up it holds the logo, the four menus (Products,
 * Developers, Resources, Company), Log in (quiet pill, lg and up) and Sign up free (near-black pill), and a menu grows
 * the notch itself into the mega panel (mega-menu.tsx). Below md it holds the logo, Sign up free and a round menu
 * button that grows it into a sheet (mobile-menu.tsx). Both pills go to the app (lib/app-links.ts); the site reads no
 * session.
 *
 * The header stays a sticky, transparent h-16 strip so the heroes that slide up under it (-mt-16) still line up; it
 * takes no pointer events itself (only the notch does), and clips sideways so an ear can never widen the page.
 */
export function SiteNav() {
    const menus = NAV_GROUPS.map((g) => ({ id: g.id, label: g.label, panel: <Panel group={g} card={featureCard(g.id)} /> }))
    return (
        <header className="pointer-events-none sticky top-0 z-40 h-16 overflow-x-clip font-sans">
            <div className="flex justify-center">
                <MegaMenu menus={menus} />
                <MobileMenu />
            </div>
        </header>
    )
}

type Card = { href: string; eyebrow: string; title: string; line: string; art: CoverId }

/** The feature card on the right of each panel. Resources shows the newest post, if one is published. */
function featureCard(id: NavGroupId): Card {
    switch (id) {
        case "products":
            return { href: SIGNUP_URL, eyebrow: `${WELCOME_CREDITS} free credits`, title: `Try ${KURA.name}`, line: KURA.subtitle, art: "keyboard" }
        case "developers":
            return { href: ROUTES.model(BOLI_CHAT.id), eyebrow: "Latest model", title: BOLI_CHAT.id, line: `${BOLI_CHAT.label}, open weights, priced in rupees`, art: "aboutBench" }
        case "resources": {
            const post = latestPost()
            if (post) return { href: entryHref(post), eyebrow: `${formatContentDate(post.date)} - ${post.category ?? "Blog"}`, title: post.title, line: post.summary, art: post.cover ?? "dhaka" }
            return { href: ROUTES.changelog, eyebrow: "Changelog", title: "What changed lately", line: "Every change to Boli as it ships.", art: "docsDesk" }
        }
        case "company":
            return { href: ROUTES.about, eyebrow: "Our story", title: "Why we built Boli", line: "Open AI for how Nepal actually writes.", art: "launch" }
    }
}

/** One mega panel, drawn inside the grown notch (no card of its own: the notch is the surface). */
function Panel({ group, card }: { group: NavGroup; card: Card }) {
    return (
        <div className="grid w-full gap-8 px-5 pb-5 pt-2 lg:grid-cols-[minmax(0,1fr)_300px] lg:px-6 lg:pb-6">
            <div className="min-w-0">
                <p className="px-3 text-xs text-boli-muted">{group.label}</p>
                <ul className="mt-2 grid gap-1 md:grid-cols-2">
                    {group.items.map((it) => {
                        const Icon = it.icon
                        const inner: ReactNode = (
                            <>
                                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-boli-ground text-boli-ink ring-1 ring-boli-line transition-colors group-hover:bg-white">
                                    <Icon className="h-[18px] w-[18px]" strokeWidth={1.6} aria-hidden />
                                </span>
                                <span className="min-w-0">
                                    <span className="flex flex-wrap items-center gap-2 text-sm font-[450] text-boli-ink">
                                        {it.label}
                                        {it.badge ? (
                                            <QuietBadge tone={navBadgeTone(it.badge)} className="h-5 px-2">
                                                {it.badge}
                                            </QuietBadge>
                                        ) : null}
                                    </span>
                                    <span className="mt-0.5 block text-[13px] leading-5 text-boli-muted">{it.subtitle}</span>
                                </span>
                            </>
                        )
                        const cls = "group flex items-start gap-3 rounded-2xl p-3"
                        return (
                            <li key={it.label} className="min-w-0">
                                {it.href ? (
                                    <SiteLink href={it.href} className={cn(cls, "cursor-pointer transition-colors hover:bg-boli-ground focus-visible:bg-boli-ground focus-visible:outline-none")}>
                                        {inner}
                                    </SiteLink>
                                ) : (
                                    <div className={cn(cls, "opacity-70")}>{inner}</div>
                                )}
                            </li>
                        )
                    })}
                </ul>
                {group.more ? (
                    <SiteLink
                        href={group.more.href}
                        className="mt-2 inline-flex cursor-pointer items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-[450] text-boli-ink underline decoration-boli-sky-ink/50 decoration-1 underline-offset-4 transition-colors hover:bg-boli-ground"
                    >
                        {group.more.label}
                        <ArrowRight aria-hidden strokeWidth={1.75} className="size-3.5" />
                    </SiteLink>
                ) : null}
            </div>
            <SiteLink
                href={card.href}
                className="group hidden min-w-0 cursor-pointer flex-col overflow-hidden rounded-2xl border border-boli-line bg-white transition-colors hover:border-boli-ink/20 lg:flex"
            >
                <ArtRoot className="relative border-b border-boli-line">
                    <div className="relative w-full" style={{ aspectRatio: "96 / 60" }} aria-hidden>
                        <div className="absolute inset-0 [&>svg]:block [&>svg]:h-full [&>svg]:w-full">
                            <PixelCover id={card.art} />
                        </div>
                    </div>
                </ArtRoot>
                <span className="block p-4">
                    <span className="block text-xs text-boli-muted">{card.eyebrow}</span>
                    <span className="mt-1 block font-serif text-lg leading-snug text-boli-ink">{card.title}</span>
                    <span className="mt-1 line-clamp-2 block text-[13px] leading-5 text-boli-text">{card.line}</span>
                </span>
            </SiteLink>
        </div>
    )
}
