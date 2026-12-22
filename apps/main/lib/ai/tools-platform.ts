import 'server-only'
import { tool } from '@repo/ai'
import { and, count, db, desc, eq, gte, lt, sql, type SQL } from '@repo/db'
import { inferenceRequest as ir, jawafMessage, payment, billingAccount } from '@repo/db/schema'
import { displayPaymentStatus, effectivePlan, findWorkspaceAccount } from '@repo/billing'
import { PLANS } from '@repo/billing/plans'
import { formatCredits } from '@repo/boli'
import { canUseProduct } from '@repo/boli/workspace-access'
import { jawafPublicLabel, jawafPublicUrl } from '@/components/jawaf/public-link'
import { windowRange, type KuraRange } from '@/lib/jawaf/kura-reads'
import { loadBot } from '@/lib/jawaf/bots'
import { shareState } from '@/lib/jawaf/share'
import { ROUTES } from '@/lib/navigation'
import { getBalanceMicro } from '@/lib/platform/credits'
import { listApiKeys } from '@/lib/platform/keys'
import { formatDay, formatRupeesMinor, PAYMENT_STATUS_LABELS, PROVIDER_NAMES } from '@/lib/platform-display'
import type { KuraRecords } from './protocol'
import { botFor, isProblem, plainly, remember, toModelOutput, type ToolContext, type ToolTurnState } from './tool-kit'
import { KURA_TOOL_SPECS } from './tool-specs'

/**
 * Kura's platform tools (plan/main/kura/kura-tools.md task 20): READ-ONLY answers about the account itself, in Normal
 * mode and bot mode. Every read is filtered by the CURRENT workspace (ctx, from the session) and gated like the page it
 * mirrors: credits and usage for any member (Home shows them), payments and the plan for the owner only (/billing),
 * API keys with API access (/keys), the bot's status with Jawaf access (botFor).
 *
 * API keys: the secret is never stored, and neither the key nor its prefix ever reaches the model or the screen here -
 * only names, dates and counts. Creating or revoking a key happens on the API keys page (a link under the reply).
 *
 * Every result carries `_summary` (one line for the chat's running summary) and, where there is something to show or a
 * page to open, `_records` (rows under the reply with the page's link as its button).
 */

const ROWS = 10

const PRODUCT_WORDS = { kura: 'Kura', api: 'API', jawaf: 'Jawaf' } as const

function within(col: typeof ir.createdAt | typeof jawafMessage.createdAt, r: KuraRange): SQL[] {
    return [...(r.since ? [gte(col, r.since)] : []), ...(r.until ? [lt(col, r.until)] : [])]
}

const credits = (micro: number): string => formatCredits(micro)

export function platformTools(ctx: ToolContext, state: ToolTurnState) {
    const ws = ctx.workspace
    const owner = ws.role === 'owner'
    const ownerOnly = { problem: `Only the owner of ${ws.name} can see payments and the plan. Ask them, or switch to your own workspace.` }

    return {
        account: tool({
            ...KURA_TOOL_SPECS.account,
            toModelOutput,
            execute: ({ show, window: win }) => plainly(async () => {
                if (show === 'credits') {
                    const balance = await getBalanceMicro(ws.id)
                    const left = credits(balance)
                    const records: KuraRecords | null = owner ? remember(state, {
                        title: `Credits - ${ws.name}`,
                        rows: [{ title: 'Credits left', sub: '1 credit = Rs 1', meta: left }],
                        all: { label: 'Open Billing', href: ROUTES.billing },
                    }) : null
                    return {
                        workspace: ws.name,
                        creditsLeft: left,
                        note: owner ? 'More credits are added on the Billing page.' : 'Only the workspace owner can add credits.',
                        _summary: `Read credits: ${left} left`,
                        ...(records ? { _records: records } : {}),
                    }
                }

                if (show === 'usage') {
                    const range = windowRange(win ?? '30d')
                    const [bySource, [jawaf]] = await db.batch([
                        db.select({ source: ir.source, requests: count(), costMicro: sql<number>`coalesce(sum(${ir.costMicro}), 0)`.mapWith(Number) })
                            .from(ir)
                            .where(and(eq(ir.workspaceId, ws.id), ...within(ir.createdAt, range)))
                            .groupBy(ir.source),
                        // Jawaf's answers are charged on jawaf_message, not inference_request (as Home reads them).
                        db.select({ requests: count(), costMicro: sql<number>`coalesce(sum(${jawafMessage.costMicro}), 0)`.mapWith(Number) })
                            .from(jawafMessage)
                            .where(and(eq(jawafMessage.workspaceId, ws.id), eq(jawafMessage.role, 'assistant'), ...within(jawafMessage.createdAt, range))),
                    ])
                    const of = (s: 'kura' | 'api') => bySource.find((r) => r.source === s)
                    const products = (['kura', 'api', 'jawaf'] as const).map((p) => {
                        const r = p === 'jawaf' ? jawaf : of(p)
                        return { product: PRODUCT_WORDS[p], requests: Number(r?.requests ?? 0), costMicro: Number(r?.costMicro ?? 0) }
                    })
                    const totalMicro = products.reduce((n, p) => n + p.costMicro, 0)
                    const totalRequests = products.reduce((n, p) => n + p.requests, 0)
                    const spent = credits(totalMicro)
                    if (!totalRequests) {
                        return { workspace: ws.name, window: range.label, requests: 0, creditsSpent: spent, note: 'Nothing was used in this window. Zero is the answer.', _summary: `Read usage, ${range.label}: nothing used` }
                    }
                    const canSeeUsagePage = canUseProduct(ws, 'api')
                    const records: KuraRecords = remember(state, {
                        title: `Usage, ${range.label}`,
                        rows: products.filter((p) => p.requests > 0).map((p) => ({
                            title: p.product,
                            sub: p.product === 'Jawaf' ? `${p.requests} answers` : `${p.requests} requests`,
                            meta: `${credits(p.costMicro)} credits`,
                        })),
                        all: canSeeUsagePage ? { label: 'Open Usage', href: ROUTES.usage } : { label: 'Open Home', href: ROUTES.dashboard },
                    })
                    return {
                        workspace: ws.name,
                        window: range.label,
                        creditsSpent: spent,
                        byProduct: products.map((p) => ({ product: p.product, requests: p.requests, credits: credits(p.costMicro) })),
                        _summary: `Read usage, ${range.label}: ${spent} credits spent`,
                        _records: records,
                    }
                }

                if (show === 'payments') {
                    if (!owner) return ownerOnly
                    const rows = await db
                        .select({
                            createdAt: payment.createdAt, fulfilledAt: payment.fulfilledAt, status: payment.status, provider: payment.provider,
                            kind: payment.kind, credits: payment.credits, amountMinor: payment.amountMinor, currency: payment.currency,
                        })
                        .from(payment)
                        .innerJoin(billingAccount, eq(billingAccount.id, payment.accountId))
                        .where(and(eq(billingAccount.ownerType, 'workspace'), eq(billingAccount.ownerId, ws.id)))
                        .orderBy(desc(payment.createdAt))
                        .limit(ROWS)
                    if (!rows.length) return { workspace: ws.name, payments: 0, note: 'No payments yet.', _summary: 'Read payments: none yet' }
                    const shown = rows.map((p) => {
                        // An unfinished payment older than 30 minutes reads Expired (as on /billing) before the hourly sweep stores it.
                        const status = PAYMENT_STATUS_LABELS[displayPaymentStatus(p.status, p.createdAt, p.fulfilledAt)] ?? p.status
                        const amount = p.currency === 'NPR' ? formatRupeesMinor(p.amountMinor) : `${p.currency} ${(p.amountMinor / 100).toFixed(2)}`
                        const what = p.kind === 'credits' ? (p.credits ? `${p.credits} credits` : 'Credits') : 'Plan'
                        return { when: formatDay(p.createdAt.toISOString()), status, amount, what, by: PROVIDER_NAMES[p.provider] ?? p.provider }
                    })
                    const records: KuraRecords = remember(state, {
                        title: 'Recent payments',
                        rows: shown.map((p) => ({ title: `${p.amount} - ${p.what}`, sub: `${p.status} - ${p.by}`, meta: p.when })),
                        all: { label: 'Open Billing', href: ROUTES.billing },
                    })
                    return {
                        workspace: ws.name,
                        shownOnScreen: shown.length,
                        payments: shown.map((p, i) => ({ n: i + 1, ...p })),
                        _summary: `Read payments: ${shown.length} recent, newest ${shown[0]!.status.toLowerCase()}`,
                        _records: records,
                    }
                }

                if (show === 'plan') {
                    if (!owner) return ownerOnly
                    // findWorkspaceAccount, not accountForWorkspace: a read never creates an account.
                    const account = await findWorkspaceAccount(ws.id)
                    const plan = account ? await effectivePlan(account.id) : null
                    const name = PLANS[plan?.plan ?? 'free'].name
                    const until = plan?.active && plan.subscription ? formatDay(plan.subscription.currentPeriodEnd.toISOString()) : null
                    const renews = !!(plan?.active && plan.subscription?.autoRenew)
                    const records: KuraRecords = remember(state, {
                        title: `Plan - ${ws.name}`,
                        rows: [{ title: name, sub: until ? `Paid until ${until}${renews ? ', renews by itself' : ''}` : PLANS[plan?.plan ?? 'free'].summary }],
                        all: { label: 'See plans', href: `${ROUTES.billing}?tab=plans` },
                    })
                    return {
                        workspace: ws.name,
                        plan: name,
                        ...(until ? { paidUntil: until, autoRenew: renews } : {}),
                        _summary: `Read the plan: ${name}${until ? ` until ${until}` : ''}`,
                        _records: records,
                    }
                }

                // keys
                if (!canUseProduct(ws, 'api')) {
                    return { problem: `This person has no API access in ${ws.name}. The workspace owner can give it under Members.` }
                }
                const keys = await listApiKeys(ws.id)
                const active = keys.filter((k) => !k.revokedAt)
                const howTo = 'Keys are created and revoked on the API keys page, never in chat. Point there; the button is under your reply.'
                const records: KuraRecords = remember(state, {
                    title: 'API keys',
                    rows: keys.length
                        ? keys.slice(0, ROWS).map((k) => ({
                            title: k.name,
                            sub: k.revokedAt ? `Revoked ${formatDay(k.revokedAt.toISOString())}` : `Created ${formatDay(k.createdAt.toISOString())}`,
                            meta: k.lastUsedAt ? `Used ${formatDay(k.lastUsedAt.toISOString())}` : 'Never used',
                        }))
                        : [{ title: 'No API keys yet', sub: 'Create one on the API keys page. It is shown once.' }],
                    ...(keys.length > ROWS ? { total: keys.length } : {}),
                    all: { label: 'Open API keys', href: ROUTES.keys },
                })
                return {
                    workspace: ws.name,
                    activeKeys: active.length,
                    revokedKeys: keys.length - active.length,
                    keys: keys.slice(0, ROWS).map((k, i) => ({
                        n: i + 1,
                        name: k.name,
                        created: formatDay(k.createdAt.toISOString()),
                        lastUsed: k.lastUsedAt ? formatDay(k.lastUsedAt.toISOString()) : 'never',
                        ...(k.revokedAt ? { revoked: true } : {}),
                    })),
                    note: howTo,
                    _summary: `Read API keys: ${active.length} active`,
                    _records: records,
                }
            }),
        }),

        bot_status: tool({
            ...KURA_TOOL_SPECS.bot_status,
            toModelOutput,
            execute: () => plainly(async () => {
                const chosen = botFor(ctx, state)
                if (isProblem(chosen)) return chosen
                const s = await shareState(await loadBot(ws.id, chosen.id))
                const live = s.status === 'live'
                const url = jawafPublicUrl(s.slug)
                const missing = [
                    s.check.sourcesRead > 0 ? null : 'Read at least one website page or file (Knowledge > Pages or Files)',
                    s.check.aboutApproved ? null : s.check.aboutDrafted ? 'Approve the About section of the facts (it is waiting for you)' : 'Write and approve the About section of the facts',
                ].filter((m): m is string => !!m)
                const state_ = s.paused ? 'paused by the Boli team' : live ? 'live' : 'draft'
                const records: KuraRecords = remember(state, {
                    title: `${s.name} - ${live ? 'Live' : 'Draft'}`,
                    rows: [
                        { title: s.name, sub: s.paused ? 'Paused by the Boli team' : live ? 'Live - anyone with the link can ask it' : 'Draft - only you can try it', ref: { kind: 'bot', id: s.botId } },
                        ...(live
                            ? [
                                { title: 'Public link', sub: jawafPublicLabel(s.slug), url },
                                { title: 'QR poster', sub: 'Print it for the counter or the door', url: `${url}/poster` },
                            ]
                            : missing.map((m) => ({ title: m, sub: 'Needed before it can go live' }))),
                    ],
                    all: { label: 'Open Share', href: ROUTES.jawafShare },
                })
                return {
                    bot: s.name,
                    status: state_,
                    ...(live ? { publicLink: url, qrPoster: 'ready on the Share page' } : { readyToGoLive: s.check.ready, missing }),
                    note: live ? 'The link and the QR poster are under your reply.' : s.check.ready ? 'It can go live from the Share page.' : 'It goes live from the Share page once nothing is missing.',
                    _summary: `Read bot status: ${s.name} is ${state_}${!live && missing.length ? `, ${missing.length} thing${missing.length === 1 ? '' : 's'} missing` : ''}`,
                    _records: records,
                }
            }),
        }),
    }
}
