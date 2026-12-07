import type { FastifyPluginAsync, FastifyReply, FastifyRequest } from 'fastify'
import { and, asc, count, desc, eq, sql } from 'drizzle-orm'
import { z } from 'zod'
import { createAuthenticate } from '../auth/authenticate.js'
import type { Database } from '../db/index.js'
import { giveaways, participants, users, winners } from '../db/schema.js'
import { finishGiveaway } from '../giveaways/finish.js'
import { publishResults } from '../giveaways/results.js'
import { parseReferrer, referralParam } from '../giveaways/referral.js'
import type {
  IsBotAdmin,
  IsChannelAdmin,
  IsChannelMember,
  PostEditor,
  PostPublisher,
  ResultsPoster,
} from '../telegram/bot-api.js'
import { TelegramApiError } from '../telegram/bot-api.js'
import { decryptToken, encryptToken } from '../security/token-crypto.js'
import {
  isFollowingChannel,
  refreshAccessToken,
  TwitchApiError,
  TwitchAuthError,
  type TwitchConfig,
} from '../twitch/oauth.js'

export type GiveawayRoutesOptions = {
  db: Database
  telegramBotToken: string
  isChannelMember: IsChannelMember
  isBotAdmin: IsBotAdmin
  publishPost: PostPublisher
  isChannelAdmin: IsChannelAdmin
  editPost: PostEditor
  postResults: ResultsPoster
  twitch?: TwitchConfig
  miniAppLink?: string
}

const SOCIAL_PLATFORMS = ['Instagram', 'YouTube', 'TikTok', 'X', 'Інше'] as const
const POST_TEXT_MAX_LENGTH = 1024

// Mirrors the frontend's draft and endpoint contract in src/@base/constants
const dateTime = z.string().refine((value) => !Number.isNaN(Date.parse(value)), { error: 'Invalid date' })
// A giveaway that ends in the past would be drawn right away, so the end must still be ahead
const futureDateTime = dateTime.refine((value) => Date.parse(value) > Date.now(), {
  error: 'Дата завершення має бути в майбутньому',
})

const createSchema = z
  .object({
    channel: z.string().trim().min(1),
    title: z.string().trim().min(1),
    endsAt: futureDateTime,
    prizes: z.number().int().min(1).max(50),
    referral: z.boolean(),
    twitchEnabled: z.boolean(),
    twitchChannel: z.string().trim(),
    socials: z.array(z.object({ id: z.number(), platform: z.enum(SOCIAL_PLATFORMS), url: z.url() })),
    text: z.string().max(POST_TEXT_MAX_LENGTH),
    hasImage: z.boolean(),
  })
  .refine((draft) => !draft.twitchEnabled || draft.twitchChannel !== '', {
    error: 'Twitch channel is required',
    path: ['twitchChannel'],
  })

const patchSchema = z
  .object({
    postText: z.string().min(1).max(POST_TEXT_MAX_LENGTH).optional(),
    endsAt: futureDateTime.optional(),
  })
  .refine((changes) => changes.postText !== undefined || changes.endsAt !== undefined, {
    error: 'Nothing to update',
  })

const idParamsSchema = z.object({ id: z.coerce.number().int().positive() })
const botPermissionsSchema = z.object({ channel: z.string().trim().min(1) })
const MAX_IMAGE_BYTES = 5 * 1024 * 1024
const checkParamsSchema = idParamsSchema.extend({ step: z.enum(['telegram', 'twitch']) })

type GiveawayRow = typeof giveaways.$inferSelect

// Failed checks log their code, so the backend log shows why a user was rejected
function rejectWith(request: FastifyRequest, reply: FastifyReply, status: number, code: string, message: string) {
  request.log.warn({ code }, message)
  return reply.code(status).send({ code, message })
}

export const giveawayRoutes: FastifyPluginAsync<GiveawayRoutesOptions> = async (
  app,
  { db, telegramBotToken, isChannelMember, isBotAdmin, publishPost, editPost, postResults, isChannelAdmin, twitch, miniAppLink },
) => {
  app.addHook('onRequest', createAuthenticate(db, telegramBotToken))

  async function requireChannelAdmin(request: FastifyRequest, reply: FastifyReply, channel: string): Promise<boolean> {
    try {
      if (await isChannelAdmin(channel, request.telegramId)) return true
    } catch (error) {
      request.log.warn({ err: error }, 'Channel admin check failed')
      const reason = error instanceof TelegramApiError ? error.message : 'unknown error'
      await reply.code(502).send({ code: 'channel_unavailable', message: 'Could not check channel admins', reason })
      return false
    }
    await rejectWith(request, reply, 403, 'not_channel_admin', 'Лише адміністратор каналу може керувати розіграшами для нього')
    return false
  }

  async function findGiveaway(id: number): Promise<GiveawayRow | undefined> {
    const [row] = await db.select().from(giveaways).where(eq(giveaways.id, id)).limit(1)
    return row
  }

  async function findOwnedGiveaway(id: number, userId: number): Promise<GiveawayRow | undefined> {
    const [row] = await db
      .select()
      .from(giveaways)
      .where(and(eq(giveaways.id, id), eq(giveaways.ownerId, userId)))
      .limit(1)
    return row
  }

  async function toDetails(giveaway: GiveawayRow) {
    const [stats] = await db
      .select({
        participantsCount: count(),
        ticketsIssued: sql<number>`coalesce(sum(${participants.baseTickets} + ${participants.referralTickets}), 0)`.mapWith(
          Number,
        ),
        referralTickets: sql<number>`coalesce(sum(${participants.referralTickets}), 0)`.mapWith(Number),
        participantsToday: sql<number>`count(*) filter (where ${participants.joinedAt} >= date_trunc('day', now()))`.mapWith(
          Number,
        ),
      })
      .from(participants)
      .where(eq(participants.giveawayId, giveaway.id))

    return {
      id: giveaway.id,
      title: giveaway.title,
      channel: giveaway.channel,
      active: giveaway.active,
      prizes: giveaway.prizes,
      twitchChannel: giveaway.twitchChannel,
      endsAt: giveaway.endsAt.toISOString(),
      postText: giveaway.postText,
      socials: giveaway.socials,
      ...stats,
    }
  }

  // Follow check for the giveaway's Twitch channel. Needs a Telegram-checked participant and a linked account
  async function checkTwitch(request: FastifyRequest, reply: FastifyReply, giveaway: GiveawayRow) {
    if (!twitch) {
      return reply.code(503).send({ message: 'Twitch linking is not configured' })
    }
    if (!giveaway.twitchEnabled) {
      return { done: true }
    }

    const [viewer] = await db
      .select({ twitchId: users.twitchId, twitchRefreshToken: users.twitchRefreshToken })
      .from(users)
      .where(eq(users.id, request.userId))
    if (!viewer?.twitchId || !viewer.twitchRefreshToken) {
      return rejectWith(request, reply, 400, 'twitch_not_linked', 'Link your Twitch account first')
    }

    const [participant] = await db
      .select()
      .from(participants)
      .where(and(eq(participants.giveawayId, giveaway.id), eq(participants.userId, request.userId)))
      .limit(1)
    if (!participant) {
      return rejectWith(request, reply, 409, 'telegram_required', 'Complete the Telegram check first')
    }

    let follows: boolean
    try {
      const storedToken = decryptToken(viewer.twitchRefreshToken, twitch.encryptionKey)
      const tokens = await refreshAccessToken(twitch, storedToken)
      // Twitch rotates refresh tokens, so the new one must be saved every time
      await db
        .update(users)
        .set({ twitchRefreshToken: encryptToken(tokens.refreshToken, twitch.encryptionKey) })
        .where(eq(users.id, request.userId))
      follows = await isFollowingChannel(twitch, tokens.accessToken, viewer.twitchId, giveaway.twitchChannel)
    } catch (error) {
      if (error instanceof TwitchAuthError) {
        await db
          .update(users)
          .set({ twitchId: null, twitchLogin: null, twitchRefreshToken: null })
          .where(eq(users.id, request.userId))
        return rejectWith(request, reply, 409, 'twitch_relink', 'Twitch link expired, link again')
      }
      request.log.warn({ err: error }, 'Twitch follow check failed')
      const reason = error instanceof TwitchApiError ? error.message : 'unknown error'
      return reply.code(502).send({ code: 'twitch_unavailable', message: 'Twitch check failed', reason })
    }

    await db.update(participants).set({ twitchDone: follows }).where(eq(participants.id, participant.id))
    return { done: follows }
  }

  // The signed-in user's profile, shown in the app header
  app.get('/me', async (request, reply) => {
    const [user] = await db
      .select({ firstName: users.firstName, username: users.username })
      .from(users)
      .where(eq(users.id, request.userId))
      .limit(1)
    if (!user) {
      return reply.code(404).send({ message: 'User not found' })
    }

    return {
      name: user.firstName,
      handle: user.username ? `@${user.username}` : '',
      memberNumber: request.userId,
    }
  })

  app.get('/giveaways/mine', async (request) => {
    const rows = await db
      .select({
        id: giveaways.id,
        title: giveaways.title,
        channel: giveaways.channel,
        active: giveaways.active,
        endsAt: giveaways.endsAt,
        participants: count(participants.id),
      })
      .from(giveaways)
      .leftJoin(participants, eq(participants.giveawayId, giveaways.id))
      .where(eq(giveaways.ownerId, request.userId))
      .groupBy(giveaways.id)
      .orderBy(desc(giveaways.createdAt))

    return rows.map((row) => ({ ...row, endsAt: row.endsAt.toISOString() }))
  })

  app.get('/giveaways/joined', async (request) => {
    const rows = await db
      .select({
        id: giveaways.id,
        title: giveaways.title,
        channel: giveaways.channel,
        active: giveaways.active,
        endsAt: giveaways.endsAt,
        tickets: sql<number>`${participants.baseTickets} + ${participants.referralTickets}`.mapWith(Number),
      })
      .from(participants)
      .innerJoin(giveaways, eq(giveaways.id, participants.giveawayId))
      .where(eq(participants.userId, request.userId))
      .orderBy(desc(participants.joinedAt))

    return rows.map((row) => ({ ...row, endsAt: row.endsAt.toISOString() }))
  })

  app.post('/giveaways', async (request, reply) => {
    const body = createSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ issues: body.error.issues })
    }

    if (!(await requireChannelAdmin(request, reply, body.data.channel))) return reply

    const draft = body.data
    const [created] = await db
      .insert(giveaways)
      .values({
        ownerId: request.userId,
        title: draft.title,
        channel: draft.channel,
        prizes: draft.prizes,
        endsAt: new Date(draft.endsAt),
        postText: draft.text,
        hasImage: draft.hasImage,
        referral: draft.referral,
        twitchEnabled: draft.twitchEnabled,
        twitchChannel: draft.twitchChannel,
        socials: draft.socials,
      })
      .returning({ id: giveaways.id })

    return reply.code(201).send({ id: created.id })
  })

  app.get('/giveaways/:id', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const giveaway = await findGiveaway(params.data.id)
    if (!giveaway) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }

    return toDetails(giveaway)
  })

  app.patch('/giveaways/:id', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    const body = patchSchema.safeParse(request.body)
    if (!params.success || !body.success) {
      return reply.code(400).send({ issues: [...(params.error?.issues ?? []), ...(body.error?.issues ?? [])] })
    }

    // Not the owner gets 404 too, so the endpoint doesn't reveal which ids exist
    const owned = await findOwnedGiveaway(params.data.id, request.userId)
    if (!owned) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }

    // A published post is edited in the channel first. The database changes only if Telegram accepts the edit
    if (body.data.postText !== undefined && owned.telegramMessageId !== null) {
      if (!miniAppLink) {
        return reply.code(503).send({ message: 'Mini App link is not configured' })
      }
      try {
        await editPost({
          channel: owned.channel,
          messageId: owned.telegramMessageId,
          text: body.data.postText,
          buttonUrl: `${miniAppLink}?startapp=join_${owned.id}`,
          hasImage: owned.image !== null,
        })
      } catch (error) {
        request.log.warn({ err: error }, 'Editing the channel post failed')
        const reason = error instanceof TelegramApiError ? error.message : 'unknown error'
        return reply.code(502).send({ code: 'post_edit_failed', message: 'Could not update the post', reason })
      }
    }

    const [updated] = await db
      .update(giveaways)
      .set({
        ...(body.data.postText !== undefined ? { postText: body.data.postText } : {}),
        ...(body.data.endsAt !== undefined ? { endsAt: new Date(body.data.endsAt) } : {}),
      })
      .where(eq(giveaways.id, owned.id))
      .returning()

    return toDetails(updated)
  })

  app.post('/giveaways/:id/finish', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const owned = await findOwnedGiveaway(params.data.id, request.userId)
    if (!owned) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }

    await finishGiveaway(db, owned.id)
    // Results go to the channel right away. If Telegram rejects them, the giveaway still ends and the timer retries
    await publishResults(db, owned.id, postResults, miniAppLink).catch((error: unknown) => {
      request.log.warn({ err: error }, 'Posting the results failed')
    })
    const [finished] = await db.select().from(giveaways).where(eq(giveaways.id, owned.id)).limit(1)

    return toDetails(finished)
  })

  app.get('/giveaways/:id/participation', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const giveaway = await findGiveaway(params.data.id)
    if (!giveaway) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }

    // A participant row is created by the Telegram check (next step), so no row means not joined yet
    const [me] = await db
      .select()
      .from(participants)
      .where(and(eq(participants.giveawayId, giveaway.id), eq(participants.userId, request.userId)))
      .limit(1)
    const [{ total }] = await db
      .select({ total: count() })
      .from(participants)
      .where(eq(participants.giveawayId, giveaway.id))

    const [viewer] = await db.select({ twitchLogin: users.twitchLogin }).from(users).where(eq(users.id, request.userId))

    // Twitch follow status is filled in from the Twitch check. Each referred friend who stays adds one bonus ticket
    return {
      telegramDone: me !== undefined,
      twitchDone: me?.twitchDone || !giveaway.twitchEnabled,
      // Giveaways without extra links have nothing to complete
      extraDone: me?.extraDone || giveaway.socials.length === 0,
      twitchLogin: viewer?.twitchLogin ?? null,
      baseTickets: me?.baseTickets ?? 0,
      referralLink:
        giveaway.referral && miniAppLink ? `${miniAppLink}?startapp=${referralParam(giveaway.id, request.userId)}` : '',
      referralFriends: me?.referralTickets ?? 0,
      referralBonus: me?.referralTickets ?? 0,
      totalParticipants: total,
    }
  })

  // Joining happens here: a user who is subscribed gets a participant row with one base ticket.
  // A user who unsubscribes is removed again, so the row always means "currently qualifies".
  app.post('/giveaways/:id/checks/:step', async (request, reply) => {
    const params = checkParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const giveaway = await findGiveaway(params.data.id)
    if (!giveaway) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }
    if (giveaway.publishedAt === null) {
      return rejectWith(request, reply, 409, 'not_published', 'Giveaway is not published yet')
    }
    if (!giveaway.active || giveaway.endsAt.getTime() <= Date.now()) {
      return rejectWith(request, reply, 409, 'giveaway_finished', 'Giveaway is finished')
    }

    if (params.data.step === 'twitch') {
      return checkTwitch(request, reply, giveaway)
    }

    let isMember: boolean
    try {
      isMember = await isChannelMember(giveaway.channel, request.telegramId)
    } catch (error) {
      request.log.warn({ err: error }, 'Telegram membership check failed')
      const reason = error instanceof TelegramApiError ? error.message : 'unknown error'
      return reply.code(502).send({ code: 'telegram_unavailable', message: 'Telegram check failed', reason })
    }

    // Joining and leaving also settle the referrer's bonus ticket, in the same transaction
    if (isMember) {
      await db.transaction(async (tx) => {
        const referrerId = parseReferrer(request.startParam, giveaway.id, request.userId)
        const [referrer] =
          referrerId === undefined
            ? []
            : await tx
                .select({ id: participants.id })
                .from(participants)
                .where(and(eq(participants.giveawayId, giveaway.id), eq(participants.userId, referrerId)))
                .limit(1)
        const referredBy = referrer && referrerId !== undefined ? referrerId : null

        const joined = await tx
          .insert(participants)
          .values({ giveawayId: giveaway.id, userId: request.userId, baseTickets: 1, referredBy })
          .onConflictDoNothing({ target: [participants.giveawayId, participants.userId] })
          .returning({ id: participants.id })

        if (joined.length > 0 && referredBy !== null) {
          await tx
            .update(participants)
            .set({ referralTickets: sql`${participants.referralTickets} + 1` })
            .where(and(eq(participants.giveawayId, giveaway.id), eq(participants.userId, referredBy)))
        }
      })
    } else {
      await db.transaction(async (tx) => {
        const [removed] = await tx
          .delete(participants)
          .where(and(eq(participants.giveawayId, giveaway.id), eq(participants.userId, request.userId)))
          .returning({ referredBy: participants.referredBy })

        if (removed?.referredBy) {
          await tx
            .update(participants)
            .set({ referralTickets: sql`greatest(${participants.referralTickets} - 1, 0)` })
            .where(and(eq(participants.giveawayId, giveaway.id), eq(participants.userId, removed.referredBy)))
        }
      })
    }

    return { done: isMember }
  })

  // Lets the Create screen warn before saving that the bot can't check subscriptions
  app.post('/bot/permissions', async (request, reply) => {
    const body = botPermissionsSchema.safeParse(request.body)
    if (!body.success) {
      return reply.code(400).send({ issues: body.error.issues })
    }

    try {
      return { isAdmin: await isBotAdmin(body.data.channel) }
    } catch (error) {
      // Telegram can't describe a channel the bot isn't in (or a wrong name), so the bot isn't an admin there
      if (error instanceof TelegramApiError) {
        request.log.info({ err: error }, 'Bot is not an admin of the channel')
        return { isAdmin: false }
      }
      throw error
    }
  })

  app.get('/giveaways/:id/winners', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const giveaway = await findGiveaway(params.data.id)
    if (!giveaway) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }

    // Empty until the giveaway is finished and drawn
    const rows = await db
      .select({
        place: winners.place,
        tickets: winners.tickets,
        username: users.username,
        name: users.firstName,
      })
      .from(winners)
      .innerJoin(users, eq(users.id, winners.userId))
      .where(eq(winners.giveawayId, giveaway.id))
      .orderBy(asc(winners.place))

    return rows.map((row) => ({
      place: row.place,
      handle: row.username ? `@${row.username}` : '',
      name: row.name,
      tickets: row.tickets,
    }))
  })

  // Marks the extra-link step done after the user opens the link. Needs the Telegram step first
  app.post('/giveaways/:id/extra-link', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const giveaway = await findGiveaway(params.data.id)
    if (!giveaway) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }
    if (giveaway.publishedAt === null) {
      return rejectWith(request, reply, 409, 'not_published', 'Giveaway is not published yet')
    }
    if (giveaway.socials.length === 0) {
      return { done: true }
    }
    if (!giveaway.active || giveaway.endsAt.getTime() <= Date.now()) {
      return rejectWith(request, reply, 409, 'giveaway_finished', 'Giveaway is finished')
    }

    const [participant] = await db
      .select({ id: participants.id })
      .from(participants)
      .where(and(eq(participants.giveawayId, giveaway.id), eq(participants.userId, request.userId)))
      .limit(1)
    if (!participant) {
      return rejectWith(request, reply, 409, 'telegram_required', 'Complete the Telegram check first')
    }

    await db.update(participants).set({ extraDone: true }).where(eq(participants.id, participant.id))
    return { done: true }
  })

  // Organizer's list. Only the owner sees it; others get 404, like the other owner-only routes
  // Uploads are the raw image bytes, so the body is kept as a buffer instead of parsed as JSON
  app.addContentTypeParser(
    ['image/png', 'image/jpeg'],
    { parseAs: 'buffer', bodyLimit: MAX_IMAGE_BYTES },
    (_request, body, done) => done(null, body),
  )

  // Attaches the post image. Allowed until the post is published
  app.post('/giveaways/:id/image', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const owned = await findOwnedGiveaway(params.data.id, request.userId)
    if (!owned) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }
    if (owned.publishedAt) {
      return rejectWith(request, reply, 409, 'already_published', 'The post is already published')
    }

    await db
      .update(giveaways)
      .set({ image: request.body as Buffer, imageType: request.headers['content-type'] ?? 'image/png' })
      .where(eq(giveaways.id, owned.id))
    return reply.code(204).send()
  })

  // Posts the giveaway to the channel once. Publishing again does nothing
  app.post('/giveaways/:id/publish', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const owned = await findOwnedGiveaway(params.data.id, request.userId)
    if (!owned) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }
    if (owned.publishedAt) {
      return toDetails(owned)
    }
    if (!(await requireChannelAdmin(request, reply, owned.channel))) return reply
    if (!miniAppLink) {
      return reply.code(503).send({ message: 'Mini App link is not configured' })
    }

    let messageId: number
    try {
      messageId = await publishPost({
        channel: owned.channel,
        text: owned.postText,
        buttonUrl: `${miniAppLink}?startapp=join_${owned.id}`,
        image: owned.image && owned.imageType ? { data: owned.image, type: owned.imageType } : null,
      })
    } catch (error) {
      request.log.warn({ err: error }, 'Publishing the post failed')
      const reason = error instanceof TelegramApiError ? error.message : 'unknown error'
      return reply.code(502).send({ code: 'post_failed', message: 'Could not publish the post', reason })
    }

    const [published] = await db
      .update(giveaways)
      .set({ telegramMessageId: messageId, publishedAt: new Date() })
      .where(eq(giveaways.id, owned.id))
      .returning()
    return toDetails(published)
  })

  app.get('/giveaways/:id/participants', async (request, reply) => {
    const params = idParamsSchema.safeParse(request.params)
    if (!params.success) {
      return reply.code(400).send({ issues: params.error.issues })
    }

    const owned = await findOwnedGiveaway(params.data.id, request.userId)
    if (!owned) {
      return reply.code(404).send({ message: 'Giveaway not found' })
    }

    const rows = await db
      .select({
        username: users.username,
        name: users.firstName,
        base: participants.baseTickets,
        referrals: participants.referralTickets,
      })
      .from(participants)
      .innerJoin(users, eq(users.id, participants.userId))
      .where(eq(participants.giveawayId, owned.id))
      .orderBy(desc(participants.joinedAt))

    return rows.map((row) => ({
      handle: row.username ? `@${row.username}` : '',
      name: row.name,
      base: row.base,
      referrals: row.referrals,
    }))
  })
}
