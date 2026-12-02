/**
 * The product's transactional templates. Each returns `{ subject, html, text }` - spread it into `sendEmail`:
 *
 *   await sendEmail({ kind: 'transactional', to: user.email, ...verifyEmail({ name: user.name, url }) })
 *
 * The plain text is written by hand (not derived), so the dev console log of a skipped mail reads cleanly.
 */
import { SITE } from '@repo/core/site'
import { bulletList, button, codeBlock, detailRows, divider, esc, fallbackLink, heading, layout, link, paragraph, signoff } from './layout'

export interface EmailContent {
    subject: string
    html: string
    text: string
}

function firstName(name: string | null | undefined): string {
    const first = (name ?? '').trim().split(/\s+/)[0]
    return first || 'there'
}

export function welcomeEmail({ name, appUrl }: { name: string | null | undefined; appUrl: string }): EmailContent {
    const hi = firstName(name)
    return {
        subject: `Welcome to ${SITE.name}`,
        html: layout({
            preheader: `Your ${SITE.name} account is ready.`,
            body:
                heading(`Welcome, ${hi}`) +
                paragraph(`Your ${esc(SITE.name)} account is ready. Chat with our open model in Kura - in Nepali, English or both - or call it from your own code with the API.`) +
                button(`Open ${SITE.name}`, appUrl),
            footnote: 'You are receiving this because an account was created with this email address.',
        }),
        text: `Welcome, ${hi}\n\nYour ${SITE.name} account is ready. Chat with our open model in Kura - in Nepali, English or both - or call it from your own code with the API.\n\nOpen ${SITE.name}: ${appUrl}`,
    }
}

export function verifyEmail({ name, url }: { name: string | null | undefined; url: string }): EmailContent {
    const hi = firstName(name)
    return {
        subject: `Confirm your email for ${SITE.name}`,
        html: layout({
            preheader: 'One click to confirm your email address.',
            body:
                heading('Confirm your email') +
                paragraph(`Hi ${esc(hi)}, press the button to confirm this is your email address. The link works for 24 hours.`) +
                button('Confirm email', url) +
                fallbackLink(url),
            footnote: "If you didn't create an account, ignore this email - nothing happens.",
        }),
        text: `Hi ${hi},\n\nConfirm your email address (the link works for 24 hours):\n${url}\n\nIf you didn't create an account, ignore this email.`,
    }
}

export function resetPasswordEmail({ name, url }: { name: string | null | undefined; url: string }): EmailContent {
    const hi = firstName(name)
    return {
        subject: `Reset your ${SITE.name} password`,
        html: layout({
            preheader: 'A link to choose a new password.',
            body:
                heading('Reset your password') +
                paragraph(`Hi ${esc(hi)}, press the button to choose a new password. The link works for one hour and only once.`) +
                button('Choose a new password', url) +
                fallbackLink(url),
            footnote: "If you didn't ask for this, ignore this email - your password stays the same.",
        }),
        text: `Hi ${hi},\n\nChoose a new password (the link works for one hour, once):\n${url}\n\nIf you didn't ask for this, ignore this email.`,
    }
}

export function passwordChangedEmail({ name, when }: { name: string | null | undefined; when?: Date }): EmailContent {
    const hi = firstName(name)
    // Nepal time, written out (a fixed locale and zone: the same words on every server).
    const at = `${new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Kathmandu' }).format(when ?? new Date())} Nepal time`
    return {
        subject: `Your ${SITE.name} password was changed`,
        html: layout({
            preheader: 'Your password was just changed.',
            body:
                heading('Your password was changed') +
                paragraph(`Hi ${esc(hi)}, the password on your account was changed on ${esc(at)}.`) +
                paragraph("If this was you, there is nothing to do. If it wasn't, reset your password right away from the sign-in page."),
            footnote: 'You are receiving this because the password on your account changed.',
        }),
        text: `Hi ${hi},\n\nThe password on your account was changed on ${at}.\nIf this wasn't you, reset your password from the sign-in page right away.`,
    }
}

export type CodePurpose = 'sign-in' | 'email-verification' | 'forget-password' | 'change-email'

const CODE_COPY: Record<CodePurpose, { subject: string; title: string; line: string }> = {
    'sign-in': { subject: 'Your sign-in code', title: 'Your sign-in code', line: 'Enter this code to sign in.' },
    'email-verification': { subject: 'Your confirmation code', title: 'Confirm your email', line: 'Enter this code to confirm your email address.' },
    'forget-password': { subject: 'Your password reset code', title: 'Reset your password', line: 'Enter this code to choose a new password.' },
    'change-email': { subject: 'Your email change code', title: 'Confirm your new email', line: 'Enter this code to confirm the change.' },
}

export function signInCodeEmail({ code, purpose = 'sign-in', minutes = 10 }: { code: string; purpose?: CodePurpose; minutes?: number }): EmailContent {
    const copy = CODE_COPY[purpose]
    return {
        subject: `${copy.subject}: ${code}`,
        html: layout({
            preheader: `${copy.line} It works for ${minutes} minutes.`,
            body: heading(copy.title) + paragraph(esc(copy.line)) + codeBlock(code, `Works for ${minutes} minutes, once.`),
            footnote: "If you didn't ask for a code, ignore this email - nobody can sign in without it.",
        }),
        text: `${copy.title}\n\n${copy.line}\n\n    ${code}\n\nWorks for ${minutes} minutes, once. If you didn't ask for it, ignore this email.`,
    }
}

export function adminInvitationEmail({
    name,
    roleLabel,
    url,
    invitedBy,
    days = 7,
}: {
    name?: string | null
    roleLabel: string
    url: string
    invitedBy?: string | null
    days?: number
}): EmailContent {
    const hi = firstName(name)
    const by = invitedBy ? ` by ${invitedBy}` : ''
    return {
        subject: `You're invited to the ${SITE.name} admin console`,
        html: layout({
            preheader: `Accept your invitation and set a password.`,
            body:
                heading('You are invited') +
                paragraph(`Hi ${esc(hi)}, you were invited${esc(by)} to the ${esc(SITE.name)} admin console as <strong>${esc(roleLabel)}</strong>.`) +
                paragraph(`Accept the invitation and set your password. The link works for ${days} days.`) +
                button('Accept invitation', url) +
                fallbackLink(url),
            footnote: "If you didn't expect this invitation, ignore this email.",
        }),
        text: `Hi ${hi},\n\nYou were invited${by} to the ${SITE.name} admin console as ${roleLabel}.\nAccept and set your password (works for ${days} days):\n${url}`,
    }
}

export function workspaceInvitationEmail({
    workspaceName,
    invitedBy,
    products,
    url,
    days = 7,
}: {
    workspaceName: string
    invitedBy?: string | null
    /** What they get, in words ("Kura, API"). */
    products: string
    url: string
    days?: number
}): EmailContent {
    const by = invitedBy ? `${invitedBy} invited you` : 'You were invited'
    return {
        subject: `Join ${workspaceName} on ${SITE.name}`,
        html: layout({
            preheader: `${by} to ${workspaceName} on ${SITE.name}.`,
            body:
                heading(`Join ${workspaceName}`) +
                paragraph(`${esc(by)} to the workspace <strong>${esc(workspaceName)}</strong> on ${esc(SITE.name)}. You get access to: ${esc(products)}.`) +
                paragraph(`Sign in or create an account with this email address, then accept. The link works for ${days} days.`) +
                button('Accept invitation', url) +
                fallbackLink(url),
            footnote: "If you didn't expect this invitation, ignore this email - nothing happens.",
        }),
        text: `${by} to the workspace ${workspaceName} on ${SITE.name}.\nYou get access to: ${products}.\n\nAccept (works for ${days} days, sign in or create an account with this email first):\n${url}\n\nIf you didn't expect this, ignore this email.`,
    }
}

/**
 * A demo Jawaf bot's claim link (admin Jawaf > Demos > Send claim email). Nepali first, then English - the business
 * reads whichever they prefer. Sent only when an admin presses Send; reply-to is the owning admin.
 */
export function jawafClaimEmail({
    businessName,
    contactName,
    botName,
    botUrl,
    claimUrl,
    days = 30,
    senderName,
}: {
    businessName: string
    contactName?: string | null
    botName: string
    /** The demo's public page (app.bolihq.com/j/<slug>). */
    botUrl: string
    claimUrl: string
    days?: number
    /** The admin who built it ("Niraj from Boli"). */
    senderName?: string | null
}): EmailContent {
    const hi = (contactName ?? '').trim() || businessName
    const from = senderName ? `${senderName}, ${SITE.name}` : `The ${SITE.name} team`
    return {
        subject: `${businessName}: your Jawaf answer assistant is ready / तपाईंको Jawaf तयार छ`,
        html: layout({
            preheader: `We built ${botName} for ${businessName}. Try it, then claim it for free.`,
            body:
                heading(`${businessName} को लागि Jawaf`) +
                paragraph(`नमस्ते ${esc(hi)}, हामीले ${esc(businessName)} को वेबसाइटबाट <strong>${esc(botName)}</strong> बनाएका छौं - ग्राहकका प्रश्नहरूको जवाफ नेपाली, रोमन नेपाली र अंग्रेजीमा तुरुन्तै दिन्छ।`) +
                paragraph(`यहाँ प्रयोग गरेर हेर्नुहोस्: ${link(botUrl)}`) +
                paragraph(`मन परे, तलको बटन थिचेर आफ्नो खातामा लिनुहोस्। लिंक ${days} दिनसम्म, एक पटक मात्र चल्छ।`) +
                button('Claim it / आफ्नो बनाउनुहोस्', claimUrl) +
                divider() +
                paragraph(`Hi ${esc(hi)}, we built <strong>${esc(botName)}</strong> from ${esc(businessName)}'s website. It answers your customers' questions at once, in Nepali, Romanized Nepali and English.`) +
                paragraph(`Try it here: ${link(botUrl)}`) +
                paragraph(`If you like it, press the button above to move it into your own ${esc(SITE.name)} account, with everything it knows. The link works for ${days} days, once.`) +
                fallbackLink(claimUrl) +
                signoff(`- ${from}`),
            footnote: 'Reply to this email with any question. If this is not your business, ignore it - nothing happens.',
        }),
        text:
            `नमस्ते ${hi},\n\nहामीले ${businessName} को वेबसाइटबाट ${botName} बनाएका छौं। प्रयोग गर्नुहोस्: ${botUrl}\n` +
            `आफ्नो खातामा लिन (लिंक ${days} दिन, एक पटक): ${claimUrl}\n\n---\n\n` +
            `Hi ${hi},\n\nWe built ${botName} from ${businessName}'s website. Try it: ${botUrl}\n` +
            `Claim it into your own ${SITE.name} account (works for ${days} days, once): ${claimUrl}\n\n- ${from}`,
    }
}

/** A bot's public page was paused (or resumed) by the Boli team - to the workspace owner. */
export function jawafBotPausedEmail({ botName, paused, reason, appUrl }: { botName: string; paused: boolean; reason?: string | null; appUrl: string }): EmailContent {
    const title = paused ? `${botName} is paused` : `${botName} is answering again`
    const line = paused
        ? `The ${SITE.name} team paused the public page and widget of ${botName}. Visitors see "This assistant is paused" until it is resumed.`
        : `The ${SITE.name} team resumed ${botName}. Its public page and widget answer visitors again.`
    return {
        subject: title,
        html: layout({
            preheader: line,
            body:
                heading(title) +
                paragraph(esc(line)) +
                (paused && reason ? paragraph(`Why: ${esc(reason)}`) : '') +
                button('Open Jawaf', appUrl),
            footnote: 'Reply to this email if you have a question about it.',
        }),
        text: `${title}\n\n${line}${paused && reason ? `\nWhy: ${reason}` : ''}\n\nOpen Jawaf: ${appUrl}`,
    }
}

// ---------------------------------------------------------------------------------------------------------------------
// Jawaf notifications (plan/repo/polish/jawaf-complete-round.md task F). Sent by packages/jawaf/src/notify.ts from the
// job that creates the event (once per event), to the people whose switch in Jawaf > Settings > Notifications is on.
// Every `url` is a link through main's /api/jawaf/open (it switches to the right workspace and bot first).
// ---------------------------------------------------------------------------------------------------------------------

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
const why = (switchName: string) => `You get this because "${switchName}" is on for you in Jawaf > Settings > Notifications.`

/** Setup step 3: the website was mapped. */
export function jawafPagesFoundEmail({ botName, found, included, url }: { botName: string; found: number; included: number; url: string }): EmailContent {
    const title = `We found ${plural(found, 'page')} for ${botName}`
    const line = `We picked the ${plural(included, 'page')} most likely to answer customers - home, prices, about, contact. Untick any you don't want, tick more if you like, then start reading.`
    const after = 'Reading takes a few minutes. You can close the tab - we email you when your fact sheet is ready.'
    return {
        subject: title,
        html: layout({
            preheader: `Pick the pages ${botName} should learn from.`,
            body: heading(title) + paragraph(esc(line)) + paragraph(esc(after)) + button('Choose pages', url) + fallbackLink(url),
            footnote: why('Setup progress'),
        }),
        text: `${title}\n\n${line}\n${after}\n\nChoose pages: ${url}`,
    }
}

/** Setup step 4 finished: pages read and the fact sheet drafted. */
export function jawafFactSheetReadyEmail({
    botName,
    pagesRead,
    pagesFailed,
    emptySections,
    url,
}: {
    botName: string
    pagesRead: number
    pagesFailed: number
    /** Fact sections left empty (Boli's model did not answer), by title. */
    emptySections: string[]
    url: string
}): EmailContent {
    const title = `${botName}'s fact sheet is ready to review`
    const read = `${botName} read ${plural(pagesRead, 'page')}${pagesFailed ? ` (${plural(pagesFailed, 'page')} could not be read)` : ''} and drafted its fact sheet: about, prices, hours, contact and common questions.`
    const check = 'Check each section and approve it - the bot answers from what you approve. Approve About and you can go live.'
    const empty = emptySections.length ? 'These were left empty - fill them in or draft them again:' : ''
    return {
        subject: title,
        html: layout({
            preheader: 'Check it, approve it, then go live.',
            body:
                heading(title) +
                paragraph(esc(read)) +
                paragraph(esc(check)) +
                (empty ? paragraph(esc(empty)) + bulletList(emptySections) : '') +
                button('Review the fact sheet', url) +
                fallbackLink(url),
            footnote: why('Setup progress'),
        }),
        text: `${title}\n\n${read}\n${check}${empty ? `\n\n${empty}\n${emptySections.map((x) => `- ${x}`).join('\n')}` : ''}\n\nReview the fact sheet: ${url}`,
    }
}

/** A website read or a file that failed (or read nothing). */
export function jawafReadFailedEmail({
    botName,
    what,
    error,
    outOfCredits,
    url,
}: {
    botName: string
    /** "your website" or the file's name. */
    what: string
    /** The job's own sentence ("The scan could not be read. Try a clearer copy."). */
    error: string
    outOfCredits: boolean
    url: string
}): EmailContent {
    const title = `${botName} could not read ${what}`
    const fix = outOfCredits
        ? 'Add credits, then press Read again in Knowledge. Pages already read are kept.'
        : 'Open Knowledge to see which pages or files failed, then read them again. If it keeps failing, reply to this email and we will look.'
    return {
        subject: title,
        html: layout({
            preheader: error,
            body: heading(title) + paragraph(`What happened: ${esc(error)}`) + paragraph(esc(fix)) + button(outOfCredits ? 'Add credits' : 'Open Knowledge', url) + fallbackLink(url),
            footnote: why('Setup progress'),
        }),
        text: `${title}\n\nWhat happened: ${error}\n${fix}\n\n${outOfCredits ? 'Add credits' : 'Open Knowledge'}: ${url}`,
    }
}

/** One reminder, a day after a bot was started, while it is still not live. */
export function jawafSetupReminderEmail({ botName, missing, url }: { botName: string; missing: string[]; url: string }): EmailContent {
    const title = `${botName} is almost ready`
    const line = `You started ${botName} yesterday. It is not live yet, so customers cannot ask it anything.`
    const left = missing.length ? 'What is left:' : 'Everything is in place - press Go live on Share.'
    return {
        subject: `Finish setting up ${botName}`,
        html: layout({
            preheader: missing[0] ?? 'Press Go live and share the link.',
            body: heading(title) + paragraph(esc(line)) + paragraph(esc(left)) + bulletList(missing) + button('Finish setup', url) + fallbackLink(url),
            footnote: `${why('Setup progress')} We send this reminder once.`,
        }),
        text: `${title}\n\n${line}\n${left}${missing.length ? `\n${missing.map((x) => `- ${x}`).join('\n')}` : ''}\n\nFinish setup: ${url}\n\nWe send this reminder once.`,
    }
}

/** A visitor left their contact details. */
export function jawafNewLeadEmail({
    botName,
    who,
    fields,
    question,
    channel,
    url,
}: {
    botName: string
    /** The visitor's name, or "A visitor". */
    who: string
    /** [label, value] with the bot's own labels. */
    fields: [string, string][]
    /** The visitor's first question in that conversation, if any. */
    question?: string | null
    /** Where they were: "Link", "QR code", "Website widget". */
    channel: string
    url: string
}): EmailContent {
    const title = `New contact: ${who}`
    const line = `${who} left their details with ${botName} (${channel}).`
    const q = question?.trim() ? question.trim().slice(0, 300) : ''
    const rows: [string, string][] = [...fields, ...(q ? ([['First question', q]] as [string, string][]) : [])]
    return {
        subject: `${title} - ${botName}`,
        html: layout({
            preheader: line,
            body: heading(title) + paragraph(esc(line)) + detailRows(rows) + paragraph('Call or message them soon - a quick reply wins the customer.') + button('Open in Contacts', url) + fallbackLink(url),
            footnote: why('New contact'),
        }),
        text: `${title}\n\n${line}\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nCall or message them soon.\nOpen in Contacts: ${url}`,
    }
}

/** One bot's day in the daily summary. */
export interface JawafDigestBot {
    name: string
    conversations: number
    notFound: number
    contacts: number
    followUpsDue: number
}

/**
 * The daily summary: one mail per person, every bot they follow that had something to tell.
 * @param upTo when the 24 hours ended, in words ("8:00 on 3 December, Nepal time").
 */
export function jawafDailySummaryEmail({ upTo, bots, url }: { upTo: string; bots: JawafDigestBot[]; url: string }): EmailContent {
    const total = bots.reduce((n, b) => n + b.conversations, 0)
    const leads = bots.reduce((n, b) => n + b.contacts, 0)
    const title = 'Your day on Jawaf'
    const line = `In the 24 hours to ${upTo}: ${plural(total, 'conversation')} and ${plural(leads, 'new contact')}.`
    const block = (b: JawafDigestBot) =>
        paragraph(`<strong>${esc(b.name)}</strong>`) +
        detailRows([
            ['Conversations', b.conversations],
            ['Could not answer', b.notFound || null],
            ['New contacts', b.contacts],
            ['Follow-ups due', b.followUpsDue || null],
        ])
    const textBlock = (b: JawafDigestBot) =>
        `${b.name}\n  Conversations: ${b.conversations}${b.notFound ? `\n  Could not answer: ${b.notFound}` : ''}\n  New contacts: ${b.contacts}${b.followUpsDue ? `\n  Follow-ups due: ${b.followUpsDue}` : ''}`
    return {
        subject: `Jawaf today: ${plural(total, 'conversation')}, ${plural(leads, 'new contact')}`,
        html: layout({
            preheader: line,
            body: heading(title) + paragraph(esc(line)) + bots.map(block).join('') + button('Open Jawaf', url) + fallbackLink(url),
            footnote: why('Daily summary'),
        }),
        text: `${title}\n\n${line}\n\n${bots.map(textBlock).join('\n\n')}\n\nOpen Jawaf: ${url}`,
    }
}

/** The very first visitor a bot ever had. */
export function jawafFirstVisitorEmail({ botName, question, channel, url }: { botName: string; question?: string | null; channel: string; url: string }): EmailContent {
    const title = `${botName} has its first visitor`
    const line = `Someone just asked ${botName} a question (${channel}). From now on, every conversation is in Jawaf > Conversations.`
    const q = question?.trim() ? question.trim().slice(0, 300) : ''
    return {
        subject: title,
        html: layout({
            preheader: q ? `They asked: ${q}` : line,
            body: heading(title) + paragraph(esc(line)) + (q ? detailRows([['They asked', q]]) : '') + button('See the conversation', url) + fallbackLink(url),
            footnote: `${why('First visitor')} It arrives once per bot.`,
        }),
        text: `${title}\n\n${line}${q ? `\n\nThey asked: ${q}` : ''}\n\nSee the conversation: ${url}`,
    }
}

/** Several questions in one hour that the bot could not answer (sent at most once an hour). */
export function jawafUnansweredEmail({ botName, count, questions, hourLabel, url }: { botName: string; count: number; questions: string[]; hourLabel: string; url: string }): EmailContent {
    const title = `${botName} could not answer ${plural(count, 'question')}`
    const line = `Between ${hourLabel}, visitors asked ${botName} things it does not know yet:`
    const fix = 'Add the answer once (Answer this, in Conversations) and the bot uses it from then on.'
    const list = questions.map((q) => q.trim().slice(0, 200)).filter(Boolean)
    return {
        subject: title,
        html: layout({
            preheader: list[0] ? `For example: ${list[0]}` : line,
            body: heading(title) + paragraph(esc(line)) + bulletList(list) + paragraph(esc(fix)) + button('Answer them', url) + fallbackLink(url),
            footnote: `${why('Unanswered questions')} At most one an hour.`,
        }),
        text: `${title}\n\n${line}\n${list.map((q) => `- ${q}`).join('\n')}\n\n${fix}\nAnswer them: ${url}`,
    }
}
