/**
 * @repo/email - Resend over fetch, typed by kind, one layout in Boli's look (AGENTS.md "Email").
 *
 *   import { sendEmail, verifyEmail } from '@repo/email'
 *   const r = await sendEmail({ kind: 'transactional', to, ...verifyEmail({ name, url }) })
 *   // r.status: 'sent' | 'skipped' (no RESEND_API_KEY - logged, body printed in development) | 'failed'
 *
 * Never a literal `from:` - RESEND_FROM_EMAIL is read at call time.
 */
export { sendEmail, sendEmailBatch, isEmailConfigured, htmlToText, RESEND_BATCH_MAX } from './send'
export type { EmailKind, SendEmailInput, SendEmailResult, TransactionalEmailInput, MarketingEmailInput, BatchEmailInput, SendEmailBatchResult } from './send'
export { layout, heading, paragraph, link, button, fallbackLink, codeBlock, divider, signoff, detailRows, bulletList, esc, escUrl } from './layout'
export {
    welcomeEmail,
    verifyEmail,
    resetPasswordEmail,
    passwordChangedEmail,
    signInCodeEmail,
    adminInvitationEmail,
    workspaceInvitationEmail,
    jawafClaimEmail,
    jawafBotPausedEmail,
    jawafPagesFoundEmail,
    jawafFactSheetReadyEmail,
    jawafReadFailedEmail,
    jawafSetupReminderEmail,
    jawafNewLeadEmail,
    jawafDailySummaryEmail,
    jawafFirstVisitorEmail,
    jawafUnansweredEmail,
} from './templates'
export type { EmailContent, CodePurpose, JawafDigestBot } from './templates'
