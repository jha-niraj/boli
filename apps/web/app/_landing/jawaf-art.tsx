import { QrCode } from "lucide-react"
import { BoliMark } from "@repo/brand/boli-mark"
import { CLAY } from "./clay"
import { ClayArt } from "./clay-art"

/*
 * The Jawaf section's picture on the landing: the clay shop scene with the words laid on top as real text (never inside the
 * image - sharp, readable, easy to change). The girl asks on her phone; Jawaf answers from the shop's own facts; the
 * blank stand on the counter becomes the QR card people scan. Positions are percentages of the picture, so they move
 * with it at every width.
 */
export function ClayJawafArt() {
    const c = CLAY.jawafCounter
    return (
        <div className="relative w-full" style={{ aspectRatio: `${c.w} / ${c.h}` }}>
            <ClayArt id="jawafCounter" className="absolute inset-0 h-full" />
            <p aria-hidden className="absolute left-[60%] top-[14%] rounded-2xl rounded-br-md bg-white px-3 py-2 text-[clamp(11px,1.6vw,15px)] leading-snug text-boli-ink shadow-[0_8px_20px_-10px_rgba(20,40,70,0.45)]">
                kati baje khulcha?
            </p>
            <p aria-hidden className="absolute left-[5%] top-[7%] flex flex-col gap-0.5 rounded-2xl rounded-bl-md bg-boli-ink px-3 py-2 text-[clamp(11px,1.6vw,15px)] leading-snug text-white shadow-[0_8px_20px_-10px_rgba(20,40,70,0.45)]">
                <span className="text-xs text-white/60">Jawaf</span>
                bihana 10 baje!
            </p>
            <span aria-hidden className="absolute left-[44.2%] top-[57%] flex h-[19%] w-[10%] flex-col items-center justify-center gap-[6%] text-boli-ink">
                <QrCode strokeWidth={1.5} className="size-[62%]" />
                <BoliMark className="h-[12%] w-auto" />
            </span>
            <span className="sr-only">A customer asks when the shop opens; Jawaf answers: at 10 in the morning.</span>
        </div>
    )
}
