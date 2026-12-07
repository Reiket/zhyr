import { z } from 'zod'
import { toTelegramHtml } from './format.js'

// Statuses that count as subscribed. "left" and "kicked" do not
const MEMBER_STATUSES = ['creator', 'administrator', 'member']
const ADMIN_STATUSES = ['creator', 'administrator']

const chatMemberResponseSchema = z.object({
  ok: z.boolean(),
  result: z.object({ status: z.string(), can_post_messages: z.boolean().optional() }).optional(),
  description: z.string().optional(),
})
const getMeResponseSchema = z.object({
  ok: z.boolean(),
  result: z.object({ id: z.number() }).optional(),
  description: z.string().optional(),
})

export type IsChannelMember = (channel: string, telegramId: number) => Promise<boolean>
export type IsBotAdmin = (channel: string) => Promise<boolean>
export type PostImage = { data: Buffer; type: string }
export type PostPublisher = (post: {
  channel: string
  text: string
  buttonUrl: string
  image: PostImage | null
}) => Promise<number>

const sentMessageResponseSchema = z.object({
  ok: z.boolean(),
  result: z.object({ message_id: z.number() }).optional(),
  description: z.string().optional(),
})

export class TelegramApiError extends Error {}

async function callBotApi<T extends z.ZodType>(
  botToken: string,
  method: string,
  body: Record<string, unknown>,
  schema: T,
): Promise<z.output<T>> {
  const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  })
  return schema.parse(await response.json())
}

// canPost is only reported for channel administrators. Anyone else is treated as allowed
async function getChatMember(botToken: string, chat: string, userId: number): Promise<{ status: string; canPost: boolean }> {
  const body = await callBotApi(botToken, 'getChatMember', { chat_id: chat, user_id: userId }, chatMemberResponseSchema)
  if (!body.ok || body.result === undefined) {
    throw new TelegramApiError(body.description ?? 'Telegram API error')
  }
  return { status: body.result.status, canPost: body.result.can_post_messages !== false }
}

async function getChatMemberStatus(botToken: string, chat: string, userId: number): Promise<string> {
  return (await getChatMember(botToken, chat, userId)).status
}

// Needs the bot to be an admin in the channel. See https://core.telegram.org/bots/api#getchatmember
export function createBotMembershipChecker(botToken: string): IsChannelMember {
  return async (channel, telegramId) => {
    const status = await getChatMemberStatus(botToken, channel, telegramId)
    return MEMBER_STATUSES.includes(status)
  }
}

// Asks Telegram whether the bot itself is an admin in the channel, so the Create screen can warn early
export function createBotAdminChecker(botToken: string): IsBotAdmin {
  let botId: number | undefined

  return async (channel) => {
    if (botId === undefined) {
      const me = await callBotApi(botToken, 'getMe', {}, getMeResponseSchema)
      if (!me.ok || me.result === undefined) {
        throw new TelegramApiError(me.description ?? 'Telegram API error')
      }
      botId = me.result.id
    }

    // An admin who cannot post would fail at publish time, so it counts as not ready
    const member = await getChatMember(botToken, channel, botId)
    return ADMIN_STATUSES.includes(member.status) && member.canPost
  }
}

// Posts the giveaway to the channel: a photo with the text as caption when there is an image, otherwise a text message.
// The button opens the Mini App. Returns the message id, which identifies the post later
export function createBotPostPublisher(botToken: string): PostPublisher {
  return async ({ channel, text, buttonUrl, image }) => {
    const form = new FormData()
    form.set('chat_id', channel)
    form.set('reply_markup', JSON.stringify({ inline_keyboard: [[{ text: 'Брати участь', url: buttonUrl }]] }))

    let method = 'sendMessage'
    if (image) {
      method = 'sendPhoto'
      form.set('caption', toTelegramHtml(text))
      form.set('parse_mode', 'HTML')
      form.set('photo', new Blob([new Uint8Array(image.data)], { type: image.type }), image.type === 'image/png' ? 'post.png' : 'post.jpg')
    } else {
      form.set('text', toTelegramHtml(text))
      form.set('parse_mode', 'HTML')
    }

    const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, { method: 'POST', body: form })
    const body = sentMessageResponseSchema.parse(await response.json())
    if (!body.ok || body.result === undefined) {
      throw new TelegramApiError(body.description ?? 'Telegram API error')
    }
    return body.result.message_id
  }
}

export type PostEditor = (post: {
  channel: string
  messageId: number
  text: string
  buttonUrl: string
  hasImage: boolean
}) => Promise<void>

const editResponseSchema = z.object({ ok: z.boolean(), description: z.string().optional() })

// Edits the channel post in place. Photo posts keep their picture and only get a new caption
export function createBotPostEditor(botToken: string): PostEditor {
  return async ({ channel, messageId, text, buttonUrl, hasImage }) => {
    const method = hasImage ? 'editMessageCaption' : 'editMessageText'
    const response = await fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: channel,
        message_id: messageId,
        [hasImage ? 'caption' : 'text']: toTelegramHtml(text),
        parse_mode: 'HTML',
        reply_markup: { inline_keyboard: [[{ text: 'Брати участь', url: buttonUrl }]] },
      }),
    })

    const body = editResponseSchema.parse(await response.json())
    // Telegram refuses an edit that changes nothing. That is already the state we want
    if (!body.ok && !body.description?.includes('message is not modified')) {
      throw new TelegramApiError(body.description ?? 'Telegram API error')
    }
  }
}

export type ResultsPost = { channel: string; replyToMessageId: number; html: string; buttonUrl?: string }
export type ResultsPoster = (post: ResultsPost) => Promise<void>

// Posts the results as a reply under the giveaway post, so they stay attached to it
export function createBotResultsPoster(botToken: string): ResultsPoster {
  return async ({ channel, replyToMessageId, html, buttonUrl }) => {
    const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        chat_id: channel,
        text: html,
        parse_mode: 'HTML',
        reply_parameters: { message_id: replyToMessageId, allow_sending_without_reply: true },
      }),
    })

    const body = editResponseSchema.parse(await response.json())
    if (!body.ok) {
      throw new TelegramApiError(body.description ?? 'Telegram API error')
    }

    if (buttonUrl) {
      // The results are already posted; a button that fails to change is only cosmetic
      await fetch(`https://api.telegram.org/bot${botToken}/editMessageReplyMarkup`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          chat_id: channel,
          message_id: replyToMessageId,
          reply_markup: { inline_keyboard: [[{ text: 'Результати', url: buttonUrl }]] },
        }),
      }).catch(() => undefined)
    }
  }
}

export type ChannelPhoto = { data: Buffer; mimeType: string }
export type ChannelDetails = { title: string; subscribers: number; photo: ChannelPhoto | null }
export type ChannelInfoFetcher = (channel: string) => Promise<ChannelDetails>

const CHANNEL_INFO_TTL_MS = 10 * 60 * 1000
const chatResponseSchema = z.object({
  ok: z.boolean(),
  result: z
    .object({
      title: z.string().optional(),
      username: z.string().optional(),
      photo: z.object({ big_file_id: z.string() }).optional(),
    })
    .optional(),
  description: z.string().optional(),
})
const memberCountResponseSchema = z.object({ ok: z.boolean(), result: z.number().optional(), description: z.string().optional() })

// Reads the channel's title, subscriber count, and photo. Cached briefly, so previews don't hit Telegram on every keystroke
export function createBotChannelInfoFetcher(botToken: string): ChannelInfoFetcher {
  const cache = new Map<string, { details: ChannelDetails; expiresAt: number }>()

  return async (channel) => {
    const cached = cache.get(channel)
    if (cached && cached.expiresAt > Date.now()) return cached.details

    const chat = chatResponseSchema.parse(await (await callChat(botToken, 'getChat', channel)).json())
    if (!chat.ok || chat.result === undefined) throw new TelegramApiError(chat.description ?? 'Telegram API error')

    const count = memberCountResponseSchema.parse(await (await callChat(botToken, 'getChatMemberCount', channel)).json())
    if (!count.ok || count.result === undefined) throw new TelegramApiError(count.description ?? 'Telegram API error')

    const photo = chat.result.photo ? await downloadChannelPhoto(botToken, chat.result.photo.big_file_id) : null
    const details = { title: chat.result.title ?? channel, subscribers: count.result, photo }
    cache.set(channel, { details, expiresAt: Date.now() + CHANNEL_INFO_TTL_MS })
    return details
  }
}

// Telegram serves files through getFile; the bot token is only used on the server
async function downloadChannelPhoto(botToken: string, fileId: string): Promise<ChannelPhoto | null> {
  const fileResponse = z
    .object({ ok: z.boolean(), result: z.object({ file_path: z.string().optional() }).optional() })
    .parse(
      await (
        await fetch(`https://api.telegram.org/bot${botToken}/getFile`, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ file_id: fileId }),
        })
      ).json(),
    )
  const filePath = fileResponse.result?.file_path
  if (!fileResponse.ok || !filePath) return null

  const image = await fetch(`https://api.telegram.org/file/bot${botToken}/${filePath}`)
  if (!image.ok) return null
  return {
    data: Buffer.from(await image.arrayBuffer()),
    mimeType: filePath.endsWith('.png') ? 'image/png' : 'image/jpeg',
  }
}

function callChat(botToken: string, method: string, channel: string) {
  return fetch(`https://api.telegram.org/bot${botToken}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: channel }),
  })
}

export type IsChannelAdmin = (channel: string, telegramId: number) => Promise<boolean>

// Whether a user is the creator or an administrator of the channel. Only they may run giveaways for it
export function createBotChannelAdminChecker(botToken: string): IsChannelAdmin {
  return async (channel, telegramId) => {
    const member = await getChatMember(botToken, channel, telegramId)
    return ADMIN_STATUSES.includes(member.status)
  }
}
