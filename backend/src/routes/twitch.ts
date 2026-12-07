import type { FastifyPluginAsync } from 'fastify'
import { eq } from 'drizzle-orm'
import { z } from 'zod'
import { createAuthenticate } from '../auth/authenticate.js'
import { createState, type LinkState, verifyState } from '../auth/state.js'
import type { Database } from '../db/index.js'
import { giveaways, participants, users } from '../db/schema.js'
import { encryptToken } from '../security/token-crypto.js'
import { buildAuthorizeUrl, exchangeCode, fetchCurrentUser, type TwitchConfig } from '../twitch/oauth.js'

export type TwitchRoutesOptions = {
  db: Database
  telegramBotToken: string
  twitch?: TwitchConfig
  frontendUrl: string
}

const idParamsSchema = z.object({ id: z.coerce.number().int().positive() })
const callbackQuerySchema = z.object({
  state: z.string(),
  code: z.string().optional(),
  error: z.string().optional(),
})

export const twitchRoutes: FastifyPluginAsync<TwitchRoutesOptions> = async (
  app,
  { db, telegramBotToken, twitch, frontendUrl },
) => {
  const authenticate = createAuthenticate(db, telegramBotToken)

  // Returns the Twitch authorize URL. The frontend sends the user there
  app.post('/giveaways/:id/twitch', { onRequest: authenticate }, async (request, reply) => {
    if (!twitch) {
      return reply.code(503).send({ message: 'Twitch linking is not configured' })
    }

    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const [giveaway] = await db
      .select({ id: giveaways.id })
      .from(giveaways)
      .where(eq(giveaways.id, params.data.id))
      .limit(1)
    if (!giveaway) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }

    const state = createState({ userId: request.userId, giveawayId: giveaway.id }, twitch.clientSecret)
    return { url: buildAuthorizeUrl(twitch, state) }
  })

  // Removes the linked Twitch account. Earlier Twitch checks belonged to that account, so they are cleared too
  app.post('/account/twitch/unlink', { onRequest: authenticate }, async (request, reply) => {
    await db
      .update(users)
      .set({ twitchId: null, twitchLogin: null, twitchRefreshToken: null })
      .where(eq(users.id, request.userId))
    await db.update(participants).set({ twitchDone: false }).where(eq(participants.userId, request.userId))
    return reply.code(204).send()
  })

  // Twitch redirects here after the user approves. Not behind Telegram auth: the signed state identifies the user
  app.get('/auth/twitch/callback', async (request, reply) => {
    if (!twitch) {
      return reply.code(503).send({ message: 'Twitch linking is not configured' })
    }

    const query = callbackQuerySchema.safeParse(request.query)
    if (!query.success) {
      return reply.code(400).send({ message: 'Missing state' })
    }

    let link: LinkState
    try {
      link = verifyState(query.data.state, twitch.clientSecret)
    } catch {
      return reply.code(400).send({ message: 'Invalid or expired state' })
    }

    // The frontend uses these params to reopen the giveaway and show the result
    const returnTo = `${frontendUrl}?giveaway=${link.giveawayId}`

    if (query.data.error || !query.data.code) {
      return reply.redirect(`${returnTo}&twitch=denied`)
    }

    try {
      const tokens = await exchangeCode(twitch, query.data.code)
      const twitchUser = await fetchCurrentUser(twitch, tokens.accessToken)
      await db
        .update(users)
        .set({
          twitchId: twitchUser.id,
          twitchLogin: twitchUser.login,
          twitchRefreshToken: encryptToken(tokens.refreshToken, twitch.encryptionKey),
        })
        .where(eq(users.id, link.userId))
      // A new Twitch account means earlier follow checks no longer apply
      await db.update(participants).set({ twitchDone: false }).where(eq(participants.userId, link.userId))
      return reply.redirect(`${returnTo}&twitch=linked`)
    } catch (error) {
      request.log.warn({ err: error }, 'Twitch linking failed')
      return reply.redirect(`${returnTo}&twitch=error`)
    }
  })
}
