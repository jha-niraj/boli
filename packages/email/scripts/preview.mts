/**
 * Every email side by side in one HTML page, to look at before a template ships (AGENTS.md "Email").
 *
 *   npx tsx packages/email/scripts/preview.mts [out.html] [--only "Welcome,Sign-in code"]   (default out: the OS temp folder)
 *
 * Each mail sits in its own iframe at 600px and at 390px (a phone), with a third copy run through Gmail-app-style
 * colour inversion. Images load from apps/main/public/email on disk, the same files the app serves.
 */
import { writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const FAKE = 'https://preview.invalid'
process.env.MAIN_APP_URL = FAKE // layout reads it at render time

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../../..')
const art = pathToFileURL(join(ROOT, 'apps/main/public/email')).href
const email = await import('../src/index.ts')
const { renewalReminderEmail } = await import('../../billing/src/reminders.ts').catch(() => ({ renewalReminderEmail: null }))

const app = 'https://boli-app.gurukulhq.com'
type Mail = { subject: string; html: string }
const mails: [string, Mail][] = [
    ['Welcome', email.welcomeEmail({ name: 'Niraj Jha', appUrl: app })],
    ['Confirm email', email.verifyEmail({ name: 'Niraj', url: `${app}/verify?token=abc123` })],
    ['Sign-in code', email.signInCodeEmail({ code: '482913' })],
    ['Reset password', email.resetPasswordEmail({ name: 'Niraj', url: `${app}/resetpassword?token=abc123` })],
    ['Password changed', email.passwordChangedEmail({ name: 'Niraj' })],
    ['Workspace invitation', email.workspaceInvitationEmail({ workspaceName: 'Himal Traders', invitedBy: 'Sita Sharma', products: 'Kura, API, Jawaf', url: `${app}/join/xyz` })],
    ['Admin invitation', email.adminInvitationEmail({ name: 'Ram', roleLabel: 'Team member', url: 'https://admin.example/join/xyz', invitedBy: 'Niraj' })],
    ['Jawaf claim', email.jawafClaimEmail({ businessName: 'Himal Traders', contactName: 'Sita', botName: 'Himal Traders Jawaf', botUrl: `${app}/j/himal-traders`, claimUrl: `${app}/claim/xyz`, senderName: 'Niraj' })],
    ['Bot paused', email.jawafBotPausedEmail({ botName: 'Himal Traders Jawaf', paused: true, reason: 'The website content needs a review.', appUrl: `${app}/jawaf` })],
    ['Jawaf pages found', email.jawafPagesFoundEmail({ botName: 'Himal Traders Jawaf', found: 48, included: 20, url: `${app}/jawaf/setup` })],
    ['Jawaf fact sheet ready', email.jawafFactSheetReadyEmail({ botName: 'Himal Traders Jawaf', pagesRead: 19, pagesFailed: 1, emptySections: ['Opening hours'], url: `${app}/jawaf/knowledge?tab=facts` })],
    ['Jawaf read failed', email.jawafReadFailedEmail({ botName: 'Himal Traders Jawaf', what: 'price-list.pdf', error: 'The scan could not be read. Try a clearer copy.', outOfCredits: false, url: `${app}/jawaf/knowledge` })],
    ['Jawaf setup reminder', email.jawafSetupReminderEmail({ botName: 'Himal Traders Jawaf', missing: ['Approve the About section of your facts', 'Press Go live on Share'], url: `${app}/jawaf/share` })],
    ['Jawaf new contact', email.jawafNewLeadEmail({ botName: 'Himal Traders Jawaf', who: 'Sita Sharma', fields: [['Name', 'Sita Sharma'], ['Phone', '9800000001'], ['Interested in', 'Bulk rice, 50 kg']], question: 'Wholesale rate kati ho?', channel: 'Link', url: `${app}/jawaf/contacts?c=abc` })],
    ['Jawaf daily summary', email.jawafDailySummaryEmail({ upTo: '08:00 on 3 December, Nepal time', bots: [{ name: 'Himal Traders Jawaf', conversations: 14, notFound: 3, contacts: 2, followUpsDue: 1 }, { name: 'Himal Kitchen', conversations: 5, notFound: 0, contacts: 0, followUpsDue: 0 }], url: `${app}/jawaf` })],
    ['Jawaf first visitor', email.jawafFirstVisitorEmail({ botName: 'Himal Traders Jawaf', question: 'Saturday ma khulcha?', channel: 'QR code', url: `${app}/jawaf/conversations?c=abc` })],
    ['Jawaf unanswered', email.jawafUnansweredEmail({ botName: 'Himal Traders Jawaf', count: 4, questions: ['Do you deliver to Bhaktapur?', 'EMI available?', 'Basmati 5 kg ko rate?'], hourLabel: '14:00 and 15:00 Nepal time', url: `${app}/jawaf/conversations` })],
    ['Broadcast (blocks)', {
        subject: 'Gemma 4 for Nepali is live',
        html: email.layout({
            preheader: 'Gemma 4 for Nepali is live - 100 free credits.',
            body: email.heading('Gemma 4 for Nepali is live') + email.paragraph('Kura now runs Gemma 4 E4B. Ask in Nepali, English or both.') + email.button('Open Kura', `${app}/kura`),
            footnote: 'You are receiving this because you have a Boli account.',
        }),
    }],
]
if (renewalReminderEmail) {
    mails.push(['Renewal reminder', renewalReminderEmail({ name: 'Niraj', planName: 'Starter', endsAt: new Date(Date.now() + 3 * 864e5), autoRenew: true, amount: 'Rs 999', billingUrl: `${app}/billing` })])
}

const onlyAt = process.argv.indexOf('--only')
const only = onlyAt > -1 ? new Set((process.argv[onlyAt + 1] ?? '').split(',').map((s) => s.trim())) : null
const shown = only ? mails.filter(([n]) => only.has(n)) : mails

const srcdoc = (html: string) => html.replaceAll(`${FAKE}/email`, art).replace(/&/g, '&amp;').replace(/"/g, '&quot;')
const frame = (html: string, w: number, invert = false) =>
    `<iframe srcdoc="${srcdoc(html)}" style="width:${w}px;height:760px;border:1px solid #ddd;border-radius:8px;background:#fff;${invert ? 'filter:invert(1) hue-rotate(180deg);' : ''}"></iframe>`

const page = `<!doctype html><html><head><meta charset="utf-8"><title>Boli emails</title>
<style>body{margin:0;padding:24px;font:14px system-ui;background:#eceae6;color:#141414}h2{margin:32px 0 4px;font-size:16px}p{margin:0 0 10px;color:#555}.row{display:flex;gap:16px;align-items:flex-start;overflow-x:auto}</style></head><body>
<h1 style="font-size:20px">Boli emails - ${shown.length} templates</h1>
${shown.map(([name, m]) => `<h2>${name}</h2><p>Subject: ${m.subject.replace(/</g, '&lt;')}</p><div class="row">${frame(m.html, 680)}${frame(m.html, 390)}${frame(m.html, 390, true)}</div>`).join('\n')}
</body></html>`

const out = resolve(process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : join(tmpdir(), 'email-preview.html'))
writeFileSync(out, page)
console.log(`${shown.length} emails -> ${out}`)
