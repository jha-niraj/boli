import { ProductTour } from "@/components/public/mocks/product-tour"
import { Band, SectionHead } from "@/components/public/section"

/*
 * The app itself (owner pick, 2026-12-10, idea block 4), right after Products: the cards say what each product is, the
 * tour shows the one account they share - Kura, API keys, Usage and Jawaf in a single frame - before the developer
 * section zooms into the code. A Segmented switch (the only client part) changes the screen.
 */
export function Tour() {
    return (
        <Band id="app" tone="white" labelledBy="app-title">
            <SectionHead align="center" kicker="The app" id="app-title" title="Everything in one place," second="nothing you have to set up." />
            <ProductTour className="mt-10 sm:mt-12" />
        </Band>
    )
}
