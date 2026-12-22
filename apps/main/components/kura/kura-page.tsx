'use client'

import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { MessagesSquare, PanelRightClose, PanelRightOpen, Plus, SlidersHorizontal } from 'lucide-react'
import { Page, type PageAction } from '@repo/ui/components/ui/page'
import { useShellNav } from '@repo/ui/components/shell/shell-context'
import { ScrollArea } from '@repo/ui/components/ui/scroll-area'
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@repo/ui/components/ui/sheet'
import { cn } from '@repo/ui/lib/utils'
import { KURA } from '@repo/boli'
import { ROUTES } from '@/lib/navigation'
import type { BoliModelStatus, ConversationView, KuraBotOption, NeedsYouList } from '@/lib/ai/types'
import { useKuraChat } from '@/stores/kura-chat.store'
import { ChatFrame } from './chat-frame'
import { KuraWelcome } from './kura-welcome'
import { ChatMessage } from './chat-message'
import { ChatComposer } from './chat-composer'
import { isLongChat, KuraNote, LongChatNote } from './kura-states'
import { SettingsPanel } from './settings-panel'
import { CodePanel } from './code-panel'
import { SideBodiesView, SideColumn, SideTabsStrip, type SideBodies, type SideTab } from './side-column'
import { useKuraBridge } from './kura-bridge'
import { NeedsYouFromPromise, NeedsYouSkeleton } from './needs-you'
import { TranscriptSkeleton } from './kura-skeleton'
import { CHAT_AREA, CHAT_COLUMN, CHAT_COLUMN_STYLE, CHAT_GUTTER, CHAT_PAGE_CLASS } from './query-keys'
import { useKuraSend } from './use-kura-send'
import { useKuraSettings } from './use-kura-settings'
import { useKuraBot } from './kura-bot.store'
import { latestOpenCard } from './kura-chat-parts'
import { CardPanel } from './kura-parts'
import { PeekPanel } from './kura-peek'
import type { KuraRef } from '@/lib/ai/protocol'
import { KuraCardContext, type KuraCardContextValue } from './kura-card-context'

/**
 * KURA - Boli's chat on our own open model, the landing after sign-in. One screen:
 *
 *   wide (lg+):  [ chat area [ column between two lines: header, rule, welcome | transcript, note, composer ] ][ right column ]
 *   below lg:    the chat alone; the right column's tabs open in a sheet
 *
 * The right column holds the tabs Settings | Code | Needs you. The chat HISTORY lives in the product sidebar (the shell,
 * kura-sidebar.tsx): its rows open a chat in place here through kura-bridge.ts. Every message goes through the ONE `send`
 * (use-kura-chat.ts) with the conversation's current settings; the Think pill in the composer is `settings.think`.
 */

const COLUMN_OPEN_KEY = 'boli.kura.column-open'

function useIsWide(): boolean {
    const [wide, setWide] = useState(false)
    useEffect(() => {
        const mq = window.matchMedia('(min-width: 1024px)')
        const on = () => setWide(mq.matches)
        on()
        mq.addEventListener('change', on)
        return () => mq.removeEventListener('change', on)
    }, [])
    return wide
}

export function KuraPage({
    initialConversation,
    needsYouPromise,
    modelStatusPromise,
    bots,
}: {
    initialConversation: ConversationView | null
    needsYouPromise: Promise<NeedsYouList>
    /** boli-chat's status from the server's cached health read (the composer's model dot). */
    modelStatusPromise: Promise<BoliModelStatus>
    /** The workspace's Jawaf bots the person can use (the composer's bot chip). */
    bots: KuraBotOption[]
}) {
    const isWide = useIsWide()
    // A card arriving opens the right column (wide). Stable: the handler is set further down, once the column exists.
    const onCardRef = useRef<(() => void) | null>(null)
    const onCard = useCallback(() => onCardRef.current?.(), [])
    const { send, press, stop, newChat, openConversation } = useKuraSend(onCard)
    const { settings, update } = useKuraSettings()

    // ── Store, seeded once per arrival (the page component is the only writer of the initial state). ──
    const [ready, setReady] = useState(false)
    useEffect(() => {
        const st = useKuraChat.getState()
        useKuraBot.getState().setBots(bots)
        useKuraBot.getState().setBot(initialConversation?.botId ?? null)
        if (initialConversation) st.load(initialConversation)
        else {
            st.reset()
            // A chat URL whose chat is gone (deleted, or another account's) becomes a new chat at /kura.
            if (window.location.pathname !== ROUTES.kura) window.history.replaceState(window.history.state, '', ROUTES.kura)
        }
        setReady(true)
        // Only on arrival: later changes come from this page itself.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [])
    const storeMessages = useKuraChat((s) => s.messages)
    const storeConversationId = useKuraChat((s) => s.conversationId)
    const storeTitle = useKuraChat((s) => s.title)
    const status = useKuraChat((s) => s.status)
    const note = useKuraChat((s) => s.note)
    const loadingConversation = useKuraChat((s) => s.loadingConversation)
    const messages = ready ? storeMessages : initialConversation?.messages ?? []
    const conversationId = ready ? storeConversationId : initialConversation?.id ?? null
    const title = (ready ? storeTitle : initialConversation?.title) || KURA.name
    const think = ready ? settings.think : initialConversation?.settings.think ?? false
    const streaming = status === 'streaming'
    const showWelcome = !loadingConversation && messages.length === 0 && !conversationId
    // Task 18: a quiet line offering a new chat once this one is long (kura-states.tsx).
    const longChat = useMemo(() => isLongChat(messages), [messages])

    // ── Composer ──
    const [draft, setDraft] = useState('')
    const composerRef = useRef<HTMLTextAreaElement | null>(null)
    // What this page's own turns showed about the model: a reply = live, the resting note = down. It outranks the
    // server's cached status (up to ~45s old) so the dot never contradicts what just happened.
    const [turnModel, setTurnModel] = useState<'live' | 'down' | null>(null)
    const modelHint = note?.kind === 'offline' ? 'down' : turnModel
    /** Send, and put the text back in the box if it got no answer (out of credits, model offline). */
    const sendText = useCallback((text: string) => {
        send(text)
            .then((ok) => {
                if (ok) setTurnModel('live')
                else if (useKuraChat.getState().note?.kind === 'offline') setTurnModel('down')
                if (!ok && useKuraChat.getState().note?.retry === text) setDraft((d) => d || text)
            })
            .catch(() => undefined)
    }, [send])
    const submit = useCallback(() => {
        const text = draft.trim()
        if (!text || useKuraChat.getState().status === 'streaming') return
        setDraft('')
        sendText(text)
    }, [draft, sendText])
    const seed = useCallback((text: string) => {
        setDraft(text)
        requestAnimationFrame(() => {
            const el = composerRef.current
            if (el) { el.focus(); el.setSelectionRange(text.length, text.length) }
        })
    }, [])
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); composerRef.current?.focus() }
        }
        document.addEventListener('keydown', onKey)
        return () => document.removeEventListener('keydown', onKey)
    }, [])
    const retry = useCallback(() => {
        const text = useKuraChat.getState().note?.retry
        if (!text) return
        useKuraChat.getState().setNote(null)
        setDraft((d) => (d.trim() === text.trim() ? '' : d))
        sendText(text)
    }, [sendText])

    // ── Transcript scroll: follow the reply while the reader is near the bottom. ──
    const viewportRef = useRef<HTMLDivElement | null>(null)
    const nearBottom = useRef(true)
    useEffect(() => {
        const el = viewportRef.current
        if (!el) return
        const onScroll = () => { nearBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120 }
        el.addEventListener('scroll', onScroll, { passive: true })
        return () => el.removeEventListener('scroll', onScroll)
    }, [])
    useEffect(() => {
        const el = viewportRef.current
        if (!el) return
        // An empty chat is the welcome screen: it opens at its top, never scrolled down (owner, 2026-11-24).
        if (messages.length === 0) { el.scrollTo({ top: 0 }); nearBottom.current = true; return }
        if (nearBottom.current) el.scrollTo({ top: el.scrollHeight })
    }, [messages])

    // ── Right column (wide only - a remembered "open" must never throw a sheet over a phone). ──
    const [columnOpen, setColumnOpen] = useState(true)
    const [tab, setTab] = useState<SideTab>('settings')
    useEffect(() => {
        if (!isWide) return
        try { if (window.localStorage.getItem(COLUMN_OPEN_KEY) === '0') setColumnOpen(false) } catch { /* default open */ }
    }, [isWide])
    const setColumn = useCallback((open: boolean) => {
        setColumnOpen(open)
        try { window.localStorage.setItem(COLUMN_OPEN_KEY, open ? '1' : '0') } catch { /* not remembered */ }
    }, [])
    useEffect(() => {
        onCardRef.current = () => { if (isWide) setColumn(true) }
    }, [isWide, setColumn])

    // ── A row's quick look (task 6): in the column (wide) or the side sheet (phone), in place of the tab's body. ──
    const [peek, setPeek] = useState<KuraRef | null>(null)
    const [sheetOpen, setSheetOpen] = useState(false)

    // ── The one answerable card: open, on the latest reply. Wide: in the column with a pointer in the chat; phone: in
    // the chat under its pointer. Never over the composer, never disabling it. ──
    const liveCard = latestOpenCard(messages)
    const onPress = useCallback((cardId: string, choice: string, display: string) => {
        press(cardId, choice, display).catch(() => undefined)
    }, [press])
    const cardContext = useMemo<KuraCardContextValue>(() => ({
        liveCardId: liveCard?.card.id ?? null,
        inColumn: isWide,
        busy: streaming,
        onPress,
        onOpenCard: () => setColumn(true),
        onPeek: (ref: KuraRef) => {
            setPeek(ref)
            if (isWide) setColumn(true)
            else setSheetOpen(true)
        },
    }), [liveCard?.card.id, isWide, streaming, onPress, setColumn])

    // ── Header height, measured, so the column's header rule meets the chat's frame rule. ──
    const rowRef = useRef<HTMLDivElement | null>(null)
    const bodyRef = useRef<HTMLDivElement | null>(null)
    const [headerHeight, setHeaderHeight] = useState<number | undefined>(undefined)
    useLayoutEffect(() => {
        const row = rowRef.current
        const body = bodyRef.current
        if (!row || !body) return
        const measure = () => setHeaderHeight(body.getBoundingClientRect().top - row.getBoundingClientRect().top)
        measure()
        const ro = new ResizeObserver(measure)
        ro.observe(row)
        ro.observe(body)
        return () => ro.disconnect()
    }, [isWide])

    // ── Phone: the same tabs in one sheet (its state sits with the quick look's, above). ──
    const showTab = useCallback((t: SideTab) => {
        setTab(t)
        setPeek(null)
        if (isWide) setColumn(true)
        else setSheetOpen(true)
    }, [isWide, setColumn])

    const startNew = useCallback(() => {
        newChat()
        // A quick look belongs to the chat it came from (testing pass 2026-12-17: it stayed open in the new chat).
        setPeek(null)
        setSheetOpen(false)
        setDraft('')
        requestAnimationFrame(() => composerRef.current?.focus())
    }, [newChat])

    // The sidebar's history rows and its New chat act here while this page is mounted (kura-bridge.ts).
    const bridge = useMemo(() => ({
        open: (id: string) => {
            setSheetOpen(false)
            setPeek(null)
            if (useKuraChat.getState().conversationId === id) return
            openConversation(id).catch(() => undefined)
        },
        newChat: startNew,
    }), [openConversation, startNew])
    useKuraBridge(bridge)
    // Phone: History is in the shell's navigation sheet (the product sidebar), opened from the header.
    const shellNav = useShellNav()

    // Header icons, one family and weight (owner, 2026-11-24: the old set looked mismatched). The panel toggle is drawn
    // from its state (open shows "close", closed shows "open"); New chat a plus. On wide screens History is the sidebar.
    const icon = 'h-[15px] w-[15px]'
    const stroke = 1.75
    const actions: PageAction[] = isWide
        ? [
            { key: 'new', label: 'New chat', icon: <Plus className={icon} strokeWidth={stroke} />, primary: true, variant: 'outline', onClick: startNew },
            // Icon only, last (owner, 2026-11-24): it sits at the edge next to the column it opens and closes.
            { key: 'side', label: columnOpen ? 'Hide side panel' : 'Show side panel', icon: columnOpen ? <PanelRightClose className={icon} strokeWidth={stroke} /> : <PanelRightOpen className={icon} strokeWidth={stroke} />, variant: 'ghost', iconOnly: true, onClick: () => setColumn(!columnOpen) },
        ]
        : [
            { key: 'settings', label: 'Settings and code', icon: <SlidersHorizontal className={icon} strokeWidth={stroke} />, variant: 'ghost', onClick: () => showTab('settings') },
            { key: 'history', label: 'History', icon: <MessagesSquare className={icon} strokeWidth={stroke} />, variant: 'ghost', onClick: shellNav.openNav },
            { key: 'new', label: 'New chat', icon: <Plus className={icon} strokeWidth={stroke} />, primary: true, variant: 'outline', onClick: startNew },
        ]

    const bodies: SideBodies = {
        settings: <SettingsPanel />,
        code: <CodePanel draft={draft} />,
        needs: (
            <Suspense fallback={<NeedsYouSkeleton />}>
                <NeedsYouFromPromise promise={needsYouPromise} />
            </Suspense>
        ),
    }

    return (
        <>
            <div ref={rowRef} className="flex h-[var(--app-page-h)] min-h-0 w-full min-w-0 overflow-hidden">
                <div className={CHAT_AREA}>
                    <div className={CHAT_COLUMN} style={CHAT_COLUMN_STYLE}>
                        <ChatFrame headerHeight={headerHeight} />
                        <Page title={title} actions={actions} bleed body="fill" bodyClassName="gap-0" className={CHAT_PAGE_CLASS}>
                            <div ref={bodyRef} className="relative flex min-h-0 min-w-0 flex-1 flex-col">
                                <ScrollArea orientation="vertical" className="min-h-0 min-w-0 flex-1" viewportRef={viewportRef}>
                                    {showWelcome ? (
                                        <KuraWelcome busy={streaming} onPrompt={sendText} onSeed={seed} />
                                    ) : loadingConversation ? (
                                        <TranscriptSkeleton />
                                    ) : (
                                        <KuraCardContext.Provider value={cardContext}>
                                            <div className={cn('flex w-full min-w-0 flex-col gap-5 py-6', CHAT_GUTTER)}>
                                                {messages.map((m) => <ChatMessage key={m.id} message={m} />)}
                                            </div>
                                        </KuraCardContext.Provider>
                                    )}
                                </ScrollArea>
                                {note && <KuraNote note={note} onRetry={note.retry ? retry : undefined} onDismiss={() => useKuraChat.getState().setNote(null)} />}
                                {!note && longChat && !loadingConversation && <LongChatNote onNewChat={startNew} busy={streaming} />}
                                <ChatComposer
                                    ref={composerRef}
                                    value={draft}
                                    onChange={setDraft}
                                    onSend={submit}
                                    onStop={stop}
                                    streaming={streaming}
                                    think={think}
                                    onThink={(on) => update({ think: on })}
                                    modelStatusPromise={modelStatusPromise}
                                    modelHint={modelHint}
                                />
                            </div>
                        </Page>
                    </div>
                </div>

                {isWide && (
                    <SideColumn
                        open={columnOpen}
                        tab={tab}
                        onTab={(t) => { setTab(t); setPeek(null) }}
                        onClose={() => setColumn(false)}
                        bodies={bodies}
                        headerHeight={headerHeight}
                        top={liveCard ? <CardPanel card={liveCard.card} busy={streaming} onPress={onPress} /> : null}
                        peek={peek ? <PeekPanel key={`${peek.kind}-${peek.id}`} peek={peek} onClose={() => setPeek(null)} /> : null}
                    />
                )}
            </div>

            {!isWide && (
                <Sheet open={sheetOpen} onOpenChange={setSheetOpen} onExitComplete={() => setPeek(null)}>
                    <SheetContent side="right" resizable={false} className="flex h-[100dvh] w-full flex-col gap-0 p-0 sm:max-w-md">
                        <SheetTitle className="sr-only">Kura side panel</SheetTitle>
                        <SheetDescription className="sr-only">Settings, code and what needs you</SheetDescription>
                        <div className="flex min-h-12 shrink-0 items-center border-b border-neutral-200 px-3 pr-12 dark:border-neutral-800">
                            <SideTabsStrip tab={tab} onTab={(t) => { setTab(t); setPeek(null) }} />
                        </div>
                        {peek ? <PeekPanel key={`${peek.kind}-${peek.id}`} peek={peek} onClose={() => setPeek(null)} /> : <SideBodiesView tab={tab} bodies={bodies} />}
                    </SheetContent>
                </Sheet>
            )}
        </>
    )
}
