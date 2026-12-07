import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import Fastify from 'fastify'
import type { Database } from './db/index.js'
import { giveawayRoutes } from './routes/giveaways.js'
import { channelRoutes } from './routes/channels.js'
import { twitchRoutes } from './routes/twitch.js'
import {
  createBotAdminChecker,
  createBotMembershipChecker,
  createBotPostEditor,
  createBotPostPublisher,
  createBotChannelAdminChecker,
  createBotChannelInfoFetcher,
  createBotResultsPoster,
  type ChannelInfoFetcher,
  type IsChannelAdmin,
  type IsBotAdmin,
  type IsChannelMember,
  type PostEditor,
  type PostPublisher,
  type ResultsPoster,
} from './telegram/bot-api.js'
import type { TwitchConfig } from './twitch/oauth.js'

export type AppOptions = {
  db: Database
  telegramBotToken: string
  corsOrigin: string
  frontendUrl?: string
  twitch?: TwitchConfig
  // Full Mini App link, used to build referral links
  miniAppLink?: string
  logger?: boolean
  // Default to the real Telegram Bot API. Tests pass fakes
  isChannelMember?: IsChannelMember
  isBotAdmin?: IsBotAdmin
  publishPost?: PostPublisher
  editPost?: PostEditor
  postResults?: ResultsPoster
  channelInfo?: ChannelInfoFetcher
  isChannelAdmin?: IsChannelAdmin
}

export function buildApp({
  db,
  telegramBotToken,
  corsOrigin,
  frontendUrl = 'http://localhost:5173',
  twitch,
  miniAppLink,
  logger = true,
  isChannelMember = createBotMembershipChecker(telegramBotToken),
  isBotAdmin = createBotAdminChecker(telegramBotToken),
  publishPost = createBotPostPublisher(telegramBotToken),
  editPost = createBotPostEditor(telegramBotToken),
  postResults = createBotResultsPoster(telegramBotToken),
  channelInfo = createBotChannelInfoFetcher(telegramBotToken),
  isChannelAdmin = createBotChannelAdminChecker(telegramBotToken),
}: AppOptions) {
  // Behind the hosting platform's proxy the client address comes from X-Forwarded-For. The rate limit needs it
  const app = Fastify({ logger, trustProxy: true })

  // Set by the auth hook on each authenticated request
  app.decorateRequest('userId', 0)
  app.decorateRequest('telegramId', 0)
  app.decorateRequest('startParam', '')

  app.register(rateLimit, { max: 300, timeWindow: '1 minute' })
  app.register(cors, { origin: corsOrigin, methods: ['GET', 'HEAD', 'POST', 'PATCH'] })
  app.get('/health', async () => ({ ok: true }))
  app.register(giveawayRoutes, { db, telegramBotToken, isChannelMember, isBotAdmin, publishPost, editPost, postResults, isChannelAdmin, twitch, miniAppLink })
  app.register(channelRoutes, { db, telegramBotToken, channelInfo })
  app.register(twitchRoutes, { db, telegramBotToken, twitch, frontendUrl })

  return app
}
