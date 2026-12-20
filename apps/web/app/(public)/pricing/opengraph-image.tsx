import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og"

/** The pricing card. */
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const alt = "Boli pricing in Nepali rupees"

export default function PricingOgImage() {
    return ogImage({ title: "Pay in rupees. Only for what you use.", kicker: "Pricing", footer: "Pay with eSewa or Khalti. Credits never expire", cover: "launch" })
}
