"use client"

import * as React from "react"
import { useQuery } from "@tanstack/react-query"
import { Button } from "@repo/ui/components/ui/button"
import { Label } from "@repo/ui/components/ui/label"
import { Skeleton } from "@repo/ui/components/ui/skeleton"
import { getJawafFreeTimes } from "@/actions/jawaf-bookings.action"
import { unwrap } from "@/components/jawaf/keys"
import { minutesOf, sayTime } from "@/lib/jawaf/bookings/nepal-time"
import type { JawafFreeTime } from "@/types/jawaf-bookings"
import { BOOKING_KEYS } from "./bookings-bits"

const PARTS: { label: string; from: number; to: number }[] = [
    { label: "Morning", from: 0, to: 720 }, { label: "Afternoon", from: 720, to: 960 }, { label: "Evening", from: 960, to: 1440 },
]

/**
 * The free times of one service on one day, from the same finder the voice agent books with (lib/jawaf/bookings).
 * Refreshed every 30 s while open, so a time a caller just took disappears. `movingId`: the booking being moved does
 * not block itself.
 */
export function FreeTimePicker({ botId, serviceId, day, value, onChange, movingId }: {
    botId: string
    serviceId: string
    day: string
    value: string
    onChange: (time: string, free: JawafFreeTime | null) => void
    movingId?: string
}) {
    const id = React.useId()
    const ready = !!serviceId && !!day
    const free = useQuery({
        queryKey: BOOKING_KEYS.free(botId, serviceId, day, movingId ?? ""),
        queryFn: async () => unwrap(await getJawafFreeTimes({ botId, serviceId, day, movingId }), "The free times could not be read."),
        enabled: ready,
        staleTime: 0,
        refetchInterval: 30_000,
    })
    const times = free.data?.times ?? []
    const chosen = times.find((t) => t.time === value) ?? null

    return (
        <div className="grid min-w-0 gap-2" aria-busy={free.isFetching}>
            <Label id={`${id}-time`}>Time</Label>
            {!ready ? (
                <p className="text-sm text-neutral-600 dark:text-neutral-400">Pick a service and a day to see the free times.</p>
            ) : free.data ? (
                times.length ? (
                    <div role="radiogroup" aria-labelledby={`${id}-time`} className="flex min-w-0 flex-col gap-3">
                        {PARTS.map((p) => {
                            const here = times.filter((t) => minutesOf(t.time) >= p.from && minutesOf(t.time) < p.to)
                            return here.length ? (
                                <div key={p.label} className="min-w-0">
                                    <p className="mb-1.5 text-xs text-neutral-600 dark:text-neutral-400">{p.label}</p>
                                    <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                                        {here.map((t) => (
                                            <Button
                                                key={t.time}
                                                type="button"
                                                role="radio"
                                                aria-checked={t.time === value}
                                                variant={t.time === value ? "default" : "outline"}
                                                size="sm"
                                                className="min-w-0 cursor-pointer px-2 font-normal tabular-nums"
                                                onClick={() => onChange(t.time, t)}
                                            >
                                                {sayTime(minutesOf(t.time))}
                                            </Button>
                                        ))}
                                    </div>
                                </div>
                            ) : null
                        })}
                        {chosen?.resource ? <p className="text-xs text-neutral-600 dark:text-neutral-400">With {chosen.resource}</p> : null}
                    </div>
                ) : (
                    <p className="text-sm text-neutral-600 dark:text-neutral-400">{free.data.note ?? "Nothing is free that day."}</p>
                )
            ) : free.isError ? (
                <div className="flex flex-col items-start gap-2">
                    <p className="text-sm text-neutral-700 dark:text-neutral-300">{free.error instanceof Error ? free.error.message : "The free times could not be read."}</p>
                    <Button type="button" size="sm" variant="outline" className="cursor-pointer" onClick={() => free.refetch()}>Try again</Button>
                </div>
            ) : (
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                    {Array.from({ length: 8 }, (_, i) => <Skeleton key={i} className="h-8 rounded-full" />)}
                </div>
            )}
        </div>
    )
}
