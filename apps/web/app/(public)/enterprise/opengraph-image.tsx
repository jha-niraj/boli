import { OG_CONTENT_TYPE, OG_SIZE, ogImage } from "@/lib/og"

/** The Enterprise page's card. No price and no customer on it: there is neither yet. */
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE
export const alt = "Boli Enterprise - an open model tuned, deployed and kept running for one business"

export default function EnterpriseOgImage() {
    return ogImage({ title: "A model of your own, with a bill you can read", kicker: "Enterprise", footer: "Tuned, deployed and kept running, in rupees", cover: "launch" })
}
