import { cn } from "@repo/ui/lib/utils"
import { CLAY, claySrc, type ClayId } from "./clay"

/*
 * One clay figure (plan/web/site/landing-clay.md): a static webp in public/clay, sized from its file so nothing shifts
 * while it loads. The site has no image loader, so a plain img with width, height and lazy loading.
 */
export function ClayArt({ id, className, eager = false }: { id: ClayId; className?: string; eager?: boolean }) {
    const c = CLAY[id]
    return (
        // eslint-disable-next-line @next/next/no-img-element -- a static file in public/, sized; the site has no image loader
        <img
            src={claySrc(id)}
            alt={c.alt}
            width={c.w}
            height={c.h}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
            className={cn("block h-auto w-full object-cover", className)}
        />
    )
}

/** The warm beige of the clay pictures' rooms, used behind them so the edge of a picture never shows as a hard line. */
export const CLAY_GROUND = "#efe6d8"
