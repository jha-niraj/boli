import { z } from 'zod'

/** POST /api/ai/chat - one Kura turn: typed text, or a press on a card (`action`), never neither. */
export const kuraChatBodySchema = z.object({
    conversationId: z.string().min(1).max(100).nullish(),
    message: z.string().trim().max(8000).optional(),
    settings: z.unknown().optional(),
    botId: z.string().min(1).max(100).nullish(),
    action: z.object({
        cardId: z.string().min(1).max(200),
        choice: z.string().min(1).max(200),
    }).optional(),
}).refine((b) => !!b.action || !!b.message, { message: 'A message or a card press is needed.' })

export type KuraChatBody = z.infer<typeof kuraChatBodySchema>
