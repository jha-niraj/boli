import { ProductCards } from "@/components/public/product-cards"
import { Band, SectionHead } from "@/components/public/section"

/** PC3: one open model and the ways in - Kura and the API live, Jawaf in pilot, Document AI and Speech soon. */
export function Products() {
    return (
        <Band id="products" labelledBy="products-title">
            <SectionHead kicker="Products" id="products-title" title="One open model," second="more ways in." />
            <ProductCards className="mt-12 sm:mt-14" />
        </Band>
    )
}
