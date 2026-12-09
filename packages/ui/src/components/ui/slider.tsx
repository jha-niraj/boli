"use client"

import * as React from "react"
import { Slider as SliderPrimitive } from "radix-ui"

import { cn } from "../../lib/utils"

/**
 * shadcn Slider on Radix (`radix-ui`): a track, the filled range and one thumb per value. Keyboard (arrows, Home, End,
 * Page Up/Down) and screen readers come from Radix. Give it an `aria-label` (or label the thumb) - it has no text. Recolour through the slots: `[&_[data-slot=slider-range]]:bg-...`.
 */
const Slider = React.forwardRef<React.ElementRef<typeof SliderPrimitive.Root>, React.ComponentPropsWithoutRef<typeof SliderPrimitive.Root> & { thumbLabel?: string }>(
	({ className, thumbLabel, ...props }, ref) => (
		<SliderPrimitive.Root
			ref={ref}
			className={cn("relative flex w-full cursor-pointer touch-none select-none items-center py-1.5 data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50", className)}
			{...props}
		>
			<SliderPrimitive.Track data-slot="slider-track" className="relative h-1.5 w-full grow overflow-hidden rounded-full bg-neutral-200">
				<SliderPrimitive.Range data-slot="slider-range" className="absolute h-full bg-neutral-900" />
			</SliderPrimitive.Track>
			{(props.value ?? props.defaultValue ?? [0]).map((_, i) => (
				<SliderPrimitive.Thumb
					key={i}
					data-slot="slider-thumb"
					aria-label={thumbLabel}
					className="block size-4 rounded-full border-2 border-neutral-900 bg-white shadow-sm transition-shadow outline-none focus-visible:ring-4 focus-visible:ring-neutral-900/15"
				/>
			))}
		</SliderPrimitive.Root>
	),
)
Slider.displayName = "Slider"

export { Slider }
