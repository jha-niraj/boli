'use client'

import { useState } from 'react'
import { Bot, Check, ChevronDown, MessageCircle } from 'lucide-react'
import { Button } from '@repo/ui/components/ui/button'
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@repo/ui/components/ui/command'
import { Popover, PopoverContent, PopoverTrigger } from '@repo/ui/components/ui/popover'
import { cn } from '@repo/ui/lib/utils'
import { SKY_RING, SKY_SOFT, SKY_TEXT } from '@/components/platform/sky'
import { useKuraBot } from './kura-bot.store'

/** Above this many bots the menu gets a search box. */
const SEARCH_FROM = 6
const NORMAL = '__normal__'

/**
 * The composer's bot chip: "Normal" chat, or one of the workspace's Jawaf bots the person can use. Sent with every turn
 * and stored on the chat; a new chat starts on Normal; a `choose_bot` answer moves it. Hidden when there is no bot to
 * pick (no Jawaf bot, or no Jawaf access).
 */
export function BotChip() {
    const bots = useKuraBot((s) => s.bots)
    const botId = useKuraBot((s) => s.botId)
    const setBot = useKuraBot((s) => s.setBot)
    const [open, setOpen] = useState(false)
    if (!bots.length) return null
    const chosen = bots.find((b) => b.id === botId) ?? null

    const pick = (value: string) => {
        setBot(value === NORMAL ? null : value)
        setOpen(false)
    }

    return (
        <Popover open={open} onOpenChange={setOpen}>
            <PopoverTrigger asChild>
                <Button
                    type="button"
                    variant="ghost"
                    aria-label={chosen ? `Bot: ${chosen.name}. Change` : 'Normal chat. Choose a bot'}
                    title={chosen ? `Kura works on ${chosen.name}` : 'Normal chat - choose a Jawaf bot to work on'}
                    className={cn(
                        'h-7 min-w-0 max-w-[8rem] shrink sm:max-w-[12rem] cursor-pointer gap-1.5 rounded-full pl-2.5 pr-2 text-xs font-normal ring-1 ring-inset focus-visible:ring-offset-0 [&_svg]:size-3.5',
                        chosen
                            ? cn('text-neutral-900 hover:text-neutral-900 dark:text-white dark:hover:text-white', SKY_SOFT, SKY_RING, 'hover:bg-boli-sky-soft')
                            : 'text-neutral-700 ring-neutral-200 hover:bg-neutral-100 hover:text-neutral-900 dark:text-neutral-300 dark:ring-neutral-800 dark:hover:bg-neutral-800 dark:hover:text-white',
                    )}
                >
                    {chosen ? <Bot className={cn('shrink-0', SKY_TEXT)} /> : <MessageCircle className="shrink-0" />}
                    {/* On a phone "Normal" is the chat icon alone (it would be cut to "Nor..."); a bot keeps its name. */}
                    <span className={cn('min-w-0 truncate', !chosen && 'sr-only sm:not-sr-only')}>{chosen ? chosen.name : 'Normal'}</span>
                    <ChevronDown className="shrink-0 opacity-60" />
                </Button>
            </PopoverTrigger>
            <PopoverContent align="start" side="top" className="w-64 p-0">
                <Command>
                    {bots.length >= SEARCH_FROM ? <CommandInput placeholder="Search bots" /> : null}
                    <CommandList>
                        <CommandEmpty>No bot has that name.</CommandEmpty>
                        <CommandGroup>
                            <CommandItem value={NORMAL} keywords={['normal', 'chat']} onSelect={() => pick(NORMAL)} className="cursor-pointer gap-2">
                                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                                <span className="min-w-0 flex-1 truncate">Normal chat</span>
                                {!chosen ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                            </CommandItem>
                        </CommandGroup>
                        <CommandGroup heading="Jawaf bots">
                            {bots.map((b) => (
                                <CommandItem key={b.id} value={b.id} keywords={[b.name]} onSelect={() => pick(b.id)} className="cursor-pointer gap-2">
                                    <Bot className="h-3.5 w-3.5 shrink-0" />
                                    <span className="min-w-0 flex-1 truncate">{b.name}</span>
                                    <span className="shrink-0 text-xs text-neutral-600 dark:text-neutral-400">{b.status === 'live' ? 'Live' : 'Draft'}</span>
                                    {chosen?.id === b.id ? <Check className="h-3.5 w-3.5 shrink-0" /> : null}
                                </CommandItem>
                            ))}
                        </CommandGroup>
                    </CommandList>
                </Command>
            </PopoverContent>
        </Popover>
    )
}
