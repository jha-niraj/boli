/** The /design tabs. A plain module (not "use client") so the server page can validate `?tab=` with it. */
export const DESIGN_TABS = [
    { value: "loaders", label: "Loaders" },
    { value: "final", label: "Final" },
    { value: "art", label: "Art" },
    { value: "screens", label: "Screens" },
    { value: "gradients", label: "Gradients" },
    { value: "navbar", label: "Navbar" },
    { value: "ideas", label: "Landing ideas" },
] as const

export type DesignTab = (typeof DESIGN_TABS)[number]["value"]

export function isDesignTab(v: string | undefined): v is DesignTab {
    return DESIGN_TABS.some((t) => t.value === v)
}
