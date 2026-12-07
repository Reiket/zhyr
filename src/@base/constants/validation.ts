import { z } from 'zod'
import { POST_TEXT_MAX_LENGTH, PRIZES_MAX, PRIZES_MIN, SOCIAL_PLATFORMS } from './giveaway'

const dateTimeString = (requiredMessage: string) =>
  z
    .string()
    .min(1, { error: requiredMessage })
    .refine((value) => !Number.isNaN(Date.parse(value)), { error: 'Некоректна дата та час' })

export const socialLinkSchema = z.object({
  platform: z.enum(SOCIAL_PLATFORMS, { error: 'Оберіть платформу' }),
  url: z
    .string()
    .trim()
    .min(1, { error: 'Вкажіть посилання' })
    .pipe(z.url({ error: 'Вкажіть коректне посилання, наприклад https://...' })),
})

export const draftSchema = z
  .object({
    channel: z.string().trim().min(1, { error: 'Вкажіть канал розіграшу' }),
    title: z.string().trim().min(1, { error: 'Вкажіть назву розіграшу' }),
    endsAt: dateTimeString('Вкажіть дату та час завершення').refine((value) => Date.parse(value) > Date.now(), {
      error: 'Дата завершення має бути в майбутньому',
    }),
    prizes: z.number().int().min(PRIZES_MIN, { error: 'Вкажіть кількість призових місць' }).max(PRIZES_MAX),
    referral: z.boolean(),
    twitchEnabled: z.boolean(),
    twitchChannel: z.string().trim(),
    extraLinksEnabled: z.boolean(),
    socials: z.array(
      z.object({
        id: z.number(),
        platform: z.enum(SOCIAL_PLATFORMS),
        url: z.string(),
      }),
    ),
    text: z.string().trim().min(1, { error: 'Вкажіть текст поста' }).max(POST_TEXT_MAX_LENGTH, {
      error: `Текст поста має бути не більше ${POST_TEXT_MAX_LENGTH} символів`,
    }),
    hasImage: z.boolean(),
  })
  .superRefine((values, ctx) => {
    if (values.twitchEnabled && values.twitchChannel === '') {
      ctx.addIssue({ code: 'custom', path: ['twitchChannel'], message: 'Вкажіть Twitch-канал' })
    }
    if (values.extraLinksEnabled && values.socials.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['socials'], message: 'Додайте хоча б одне посилання або вимкніть перемикач' })
    }
  })

export const postTextSchema = z.object({
  text: z
    .string()
    .trim()
    .min(1, { error: 'Текст поста не може бути порожнім' })
    .max(POST_TEXT_MAX_LENGTH, { error: `Текст поста має бути не більше ${POST_TEXT_MAX_LENGTH} символів` }),
})

export const endsAtSchema = z.object({
  endsAt: dateTimeString('Вкажіть нову дату та час').refine((value) => Date.parse(value) > Date.now(), {
    error: 'Дата завершення має бути в майбутньому',
  }),
})

export type DraftFormValues = z.infer<typeof draftSchema>
export type SocialFormValues = z.infer<typeof socialLinkSchema>
export type PostTextFormValues = z.infer<typeof postTextSchema>
export type EndsAtFormValues = z.infer<typeof endsAtSchema>
