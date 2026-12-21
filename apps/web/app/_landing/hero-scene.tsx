"use client"

import { useEffect, useRef, useState } from "react"
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion"
import { cn } from "@repo/ui/lib/utils"
import { CLAY, claySrc } from "./clay"

/*
 * The hero's clay valley, alive (owner, 2026-12-21, plan/web/site/landing-clay.md).
 *
 * Loading, so it never looks odd: the still picture paints first and IS the video's first frame (cut from the clip),
 * so the switch to video cannot jump. The video is fetched only after the page has finished loading and the browser
 * is idle - it never competes with the headline (the LCP) - and it is shown only once it is actually playing.
 *
 * The loop (owner, 2026-12-21: "after the video finishes it should start again"): the clip's last frame is not its
 * first (people walk), so a plain `loop` would jump. Instead, at the end the video fades out over LOOP_FADE_MS onto the
 * still beneath - which is the first frame - then rewinds and shows again at once: frame 0 is the still, so that step
 * is invisible. The eye sees one soft dissolve back to the start. Off screen it pauses; back on screen it resumes.
 * WebM (VP9, ~300 kB) where the browser can play it, MP4 (H.264, ~550 kB) otherwise; a phone gets the tall clip.
 * No video at all with reduced motion or Save-Data: the still stays.
 *
 * Scrolling: as the hero leaves, the scene drifts down at a fraction of the page speed and grows a little, so it
 * feels like walking into the valley. Transform only, no layout work.
 */
const WIDE = "(min-width: 640px)"
const LOOP_FADE_MS = 900

export function HeroScene() {
    const ref = useRef<HTMLDivElement | null>(null)
    const video = useRef<HTMLVideoElement | null>(null)
    /** Whether the video layer covers the still; `soft` picks the slow fade (in at first, out at each loop end). */
    const [shown, setShown] = useState(false)
    const [soft, setSoft] = useState(true)
    const rewound = useRef(false)
    const reduce = useReducedMotion()
    const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end start"] })
    const y = useTransform(scrollYProgress, [0, 1], ["0%", "16%"])
    const scale = useTransform(scrollYProgress, [0, 1], [1, 1.06])

    useEffect(() => {
        if (reduce) return
        const nav = navigator as Navigator & { connection?: { saveData?: boolean } }
        if (nav.connection?.saveData) return
        const v = video.current
        if (!v) return
        let cancelled = false
        const start = () => {
            if (cancelled) return
            const base = window.matchMedia(WIDE).matches ? "/clay/hero-wide" : "/clay/hero-phone"
            v.src = v.canPlayType('video/webm; codecs="vp9"') ? `${base}.webm` : `${base}.mp4`
            v.play().catch(() => {
                /* autoplay refused: the still stays, which is fine */
            })
        }
        const whenIdle = () => {
            const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }
            if (w.requestIdleCallback) w.requestIdleCallback(start, { timeout: 1500 })
            else window.setTimeout(start, 300)
        }
        if (document.readyState === "complete") whenIdle()
        else window.addEventListener("load", whenIdle, { once: true })
        return () => {
            cancelled = true
            window.removeEventListener("load", whenIdle)
        }
    }, [reduce])

    // The loop and the pause off screen.
    useEffect(() => {
        const v = video.current
        const box = ref.current
        if (reduce || !v || !box) return
        let timer = 0
        let visible = true
        const onEnded = () => {
            setSoft(true)
            setShown(false)
            timer = window.setTimeout(() => {
                v.currentTime = 0
                rewound.current = true
                if (visible) v.play().catch(() => {})
            }, LOOP_FADE_MS)
        }
        const io = new IntersectionObserver(([e]) => {
            visible = Boolean(e?.isIntersecting)
            if (!v.src) return
            if (visible && v.paused && !v.ended) v.play().catch(() => {})
            else if (!visible && !v.paused) v.pause()
        })
        v.addEventListener("ended", onEnded)
        io.observe(box)
        return () => {
            window.clearTimeout(timer)
            v.removeEventListener("ended", onEnded)
            io.disconnect()
        }
    }, [reduce])

    const onPlaying = () => {
        // The first time: a soft fade in. After a rewind: at once, because frame 0 is the still underneath.
        setSoft(!rewound.current)
        rewound.current = false
        setShown(true)
    }

    const wide = CLAY.heroWide
    const phone = CLAY.heroPhone
    const fill = "pointer-events-none absolute inset-0 h-full w-full object-cover object-[50%_100%]"
    return (
        <div ref={ref} className="absolute inset-0 overflow-hidden">
            <motion.div className="absolute inset-0 origin-bottom will-change-transform" style={reduce ? undefined : { y, scale }}>
                <picture>
                    <source media={WIDE} srcSet={claySrc("heroWide")} width={wide.w} height={wide.h} />
                    {/* eslint-disable-next-line @next/next/no-img-element -- a static file in public/, sized; the site has no image loader */}
                    <img src={claySrc("heroPhone")} alt={wide.alt} width={phone.w} height={phone.h} fetchPriority="high" decoding="async" className={fill} />
                </picture>
                <video
                    ref={video}
                    muted
                    playsInline
                    preload="none"
                    aria-hidden
                    tabIndex={-1}
                    disablePictureInPicture
                    onPlaying={onPlaying}
                    className={cn(fill, "transition-opacity ease-out", shown ? "opacity-100" : "opacity-0")}
                    style={{ transitionDuration: soft ? `${LOOP_FADE_MS}ms` : "0ms" }}
                />
            </motion.div>
        </div>
    )
}
