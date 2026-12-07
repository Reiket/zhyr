import type { FastifyPluginAsync } from 'fastify'
import { z } from 'zod'
import { createAuthenticate } from '../auth/authenticate.js'
import type { Database } from '../db/index.js'
import { TelegramApiError, type ChannelInfoFetcher } from '../telegram/bot-api.js'

export type ChannelRoutesOptions = {
  db: Database
  telegramBotToken: string
  channelInfo: ChannelInfoFetcher
}

const channelQuerySchema = z.object({ channel: z.string().trim().min(2) })

export const channelRoutes: FastifyPluginAsync<ChannelRoutesOptions> = async (app, { db, telegramBotToken, channelInfo }) => {
  const authenticate = createAuthenticate(db, telegramBotToken)

  // Title, subscriber count, and where the photo is. The photo itself comes from /channels/photo
  app.get('/channels/info', { onRequest: authenticate }, async (request, reply) => {
    const query = channelQuerySchema.safeParse(request.query)
    if (!query.success) {
      return reply.code(400).send({ issues: query.error.issues })
    }

    try {
      const details = await channelInfo(query.data.channel)
      return {
        title: details.title,
        subscribers: details.subscribers,
        photoUrl: details.photo ? `/channels/photo?channel=${encodeURIComponent(query.data.channel)}` : null,
      }
    } catch (error) {
      request.log.warn({ err: error }, 'Reading the channel failed')
      const reason = error instanceof TelegramApiError ? error.message : 'unknown error'
      return reply.code(502).send({ code: 'channel_unavailable', message: 'Could not read the channel', reason })
    }
  })

  // Public on purpose: <img> tags cannot send the sign-in header, and a channel's photo is public anyway
  app.get('/channels/photo', async (request, reply) => {
    const query = channelQuerySchema.safeParse(request.query)
    if (!query.success) {
      return reply.code(400).send({ issues: query.error.issues })
    }

    try {
      const details = await channelInfo(query.data.channel)
      if (!details.photo) {
        return reply.code(404).send({ message: 'The channel has no photo' })
      }
      return reply.header('cache-control', 'public, max-age=600').type(details.photo.mimeType).send(details.photo.data)
    } catch (error) {
      request.log.warn({ err: error }, 'Reading the channel photo failed')
      return reply.code(502).send({ code: 'channel_unavailable', message: 'Could not read the channel photo' })
    }
  })
}
