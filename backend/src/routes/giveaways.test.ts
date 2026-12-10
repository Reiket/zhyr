import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { participants, users } from '../db/schema.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import { syncParticipant } from '../giveaways/qualification.js'
import { TelegramApiError } from '../telegram/bot-api.js'

const BOT_TOKEN = '123:test-token'
const CORS_ORIGIN = 'http://localhost:5173'
const MINI_APP_LINK = 'https://t.me/zhyrhubnia_bot/app'
const OWNER = { id: 1, first_name: 'Owner' }
const GUEST = { id: 2, first_name: 'Guest' }

const draft = {
  channel: '@slatehub_',
  title: 'Розіграш 3 × Telegram Premium',
  endsAt: '2099-12-01T20:00',
  prizes: 3,
  referral: true,
  twitchEnabled: true,
  twitchChannel: 'slatehub_',
  socials: [{ id: 1, platform: 'YouTube', url: 'https://youtube.com/@slatehub' }],
  text: 'Post text',
  hasImage: true,
}

function as(user: { id: number; first_name: string }) {
  return { authorization: `tma ${signInitData(user, BOT_TOKEN)}` }
}

describe('giveaway routes', () => {
  let app: FastifyInstance
  let db: Database
  let giveawayId: number
  let checkGiveawayId: number

  // Stands in for the Telegram Bot API so tests stay offline
  let memberNow = true
  let checkFails = false
  const fakeMembership = async () => {
    if (checkFails) throw new TelegramApiError('Bad Request: chat not found')
    return memberNow
  }
  // The bot is an admin only in @testzhyr
  const fakeBotAdmin = async (channel: string) => {
    if (channel === '@missing') throw new TelegramApiError('Bad Request: chat not found')
    return channel === '@testzhyr'
  }

  before(async () => {
    db = await createTestDb()
    app = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: CORS_ORIGIN,
      logger: false,
      isChannelMember: fakeMembership,
      isBotAdmin: fakeBotAdmin,
      isChannelAdmin: async () => true,
      publishPost: async () => 1,
      editPost: async () => {},
      miniAppLink: MINI_APP_LINK,
    })
    await app.ready()
  })

  after(() => app.close())

  it('rejects requests without valid Telegram initData', async () => {
    const response = await app.inject({ method: 'GET', url: '/giveaways/mine' })
    assert.equal(response.statusCode, 401)
  })

  it('answers CORS preflight without requiring auth', async () => {
    const response = await app.inject({
      method: 'OPTIONS',
      url: '/giveaways/mine',
      headers: { origin: CORS_ORIGIN, 'access-control-request-method': 'GET' },
    })
    assert.equal(response.headers['access-control-allow-origin'], CORS_ORIGIN)
    assert.notEqual(response.statusCode, 401)
  })

  it('creates a giveaway for the signed-in owner', async () => {
    const response = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    assert.equal(response.statusCode, 201)
    giveawayId = response.json().id
    assert.equal(typeof giveawayId, 'number')
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
  })

  it('lists the owner’s giveaways with a participant count', async () => {
    const response = await app.inject({ method: 'GET', url: '/giveaways/mine', headers: as(OWNER) })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(
      response.json().map((item: { id: number; title: string; participants: number }) => [item.id, item.title, item.participants]),
      [[giveawayId, draft.title, 0]],
    )
  })

  it('returns giveaway details to any signed-in user', async () => {
    const response = await app.inject({ method: 'GET', url: `/giveaways/${giveawayId}`, headers: as(GUEST) })
    assert.equal(response.statusCode, 200)
    assert.equal(response.json().postText, 'Post text')
    assert.equal(response.json().participantsCount, 0)
  })

  it('returns 404 for unknown giveaways', async () => {
    const response = await app.inject({ method: 'GET', url: '/giveaways/999999', headers: as(GUEST) })
    assert.equal(response.statusCode, 404)
  })

  it('lets only the owner edit the post text', async () => {
    const payload = { postText: 'Updated text' }

    const asGuest = await app.inject({ method: 'PATCH', url: `/giveaways/${giveawayId}`, headers: as(GUEST), payload })
    assert.equal(asGuest.statusCode, 404)

    const asOwner = await app.inject({ method: 'PATCH', url: `/giveaways/${giveawayId}`, headers: as(OWNER), payload })
    assert.equal(asOwner.statusCode, 200)
    assert.equal(asOwner.json().postText, 'Updated text')
  })

  it('lets only the owner finish a giveaway', async () => {
    const asGuest = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(GUEST) })
    assert.equal(asGuest.statusCode, 404)

    const asOwner = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(OWNER) })
    assert.equal(asOwner.statusCode, 200)
    assert.equal(asOwner.json().active, false)
  })

  it('rejects invalid drafts', async () => {
    const tooManyPrizes = await app.inject({
      method: 'POST',
      url: '/giveaways',
      headers: as(OWNER),
      payload: { ...draft, prizes: 0 },
    })
    assert.equal(tooManyPrizes.statusCode, 400)

    const missingTwitchChannel = await app.inject({
      method: 'POST',
      url: '/giveaways',
      headers: as(OWNER),
      payload: { ...draft, twitchChannel: '' },
    })
    assert.equal(missingTwitchChannel.statusCode, 400)
  })

  it('returns no joined giveaways before anyone joins', async () => {
    const response = await app.inject({ method: 'GET', url: '/giveaways/joined', headers: as(GUEST) })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.json(), [])
  })

  it('reports no participation for a user who has not joined', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/giveaways/${giveawayId}/participation`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 200)
    assert.equal(response.json().telegramDone, false)
    assert.equal(response.json().totalParticipants, 0)
  })

  it('reports a joined participant and the totals', async () => {
    const [guest] = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, GUEST.id))
    await db
      .insert(participants)
      .values({ giveawayId, userId: guest.id, baseTickets: 1, telegramDone: true, twitchDone: true, extraDone: true })
    await syncParticipant(db, giveawayId, guest.id)

    const response = await app.inject({
      method: 'GET',
      url: `/giveaways/${giveawayId}/participation`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 200)
    assert.equal(response.json().telegramDone, true)
    assert.equal(response.json().baseTickets, 1)
    assert.equal(response.json().totalParticipants, 1)

    const details = await app.inject({ method: 'GET', url: `/giveaways/${giveawayId}`, headers: as(OWNER) })
    assert.equal(details.json().participantsCount, 1)
    assert.equal(details.json().ticketsIssued, 1)
  })

  it('returns 404 for participation of an unknown giveaway', async () => {
    const response = await app.inject({ method: 'GET', url: '/giveaways/999999/participation', headers: as(GUEST) })
    assert.equal(response.statusCode, 404)
  })

  it('records a subscribed user’s progress, but counts them only once every requirement is met', async () => {
    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    checkGiveawayId = created.json().id
    await app.inject({ method: 'POST', url: `/giveaways/${checkGiveawayId}/publish`, headers: as(OWNER) })

    memberNow = true
    const check = await app.inject({
      method: 'POST',
      url: `/giveaways/${checkGiveawayId}/checks/telegram`,
      headers: as(GUEST),
    })
    assert.equal(check.statusCode, 200)
    assert.deepEqual(check.json(), { done: true })

    const participation = await app.inject({
      method: 'GET',
      url: `/giveaways/${checkGiveawayId}/participation`,
      headers: as(GUEST),
    })
    assert.equal(participation.json().telegramDone, true)
    // Twitch is still missing, so no ticket yet
    assert.equal(participation.json().baseTickets, 0)
  })

  it('does not duplicate a participant who checks again', async () => {
    const check = await app.inject({
      method: 'POST',
      url: `/giveaways/${checkGiveawayId}/checks/telegram`,
      headers: as(GUEST),
    })
    assert.deepEqual(check.json(), { done: true })

    const details = await app.inject({ method: 'GET', url: `/giveaways/${checkGiveawayId}`, headers: as(OWNER) })
    assert.equal(details.json().participantsCount, 0)
  })

  it('removes a participant who is no longer subscribed', async () => {
    memberNow = false
    const check = await app.inject({
      method: 'POST',
      url: `/giveaways/${checkGiveawayId}/checks/telegram`,
      headers: as(GUEST),
    })
    assert.deepEqual(check.json(), { done: false })

    const participation = await app.inject({
      method: 'GET',
      url: `/giveaways/${checkGiveawayId}/participation`,
      headers: as(GUEST),
    })
    assert.equal(participation.json().telegramDone, false)

    const details = await app.inject({ method: 'GET', url: `/giveaways/${checkGiveawayId}`, headers: as(OWNER) })
    assert.equal(details.json().participantsCount, 0)
  })

  it('reports a Telegram API failure as 502 without changing participants', async () => {
    memberNow = true
    checkFails = true
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${checkGiveawayId}/checks/telegram`,
      headers: as(GUEST),
    })
    checkFails = false

    assert.equal(response.statusCode, 502)
    assert.equal(response.json().message, 'Telegram check failed')
    assert.equal(response.json().reason, 'Bad Request: chat not found')
  })

  it('rejects Telegram checks on finished giveaways', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/checks/telegram`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 409)
  })

  it('returns 503 for the Twitch check when Twitch is not configured', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${checkGiveawayId}/checks/twitch`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 503)
  })

  it('reports whether the bot is an admin of the channel', async () => {
    const admin = await app.inject({
      method: 'POST',
      url: '/bot/permissions',
      headers: as(OWNER),
      payload: { channel: '@testzhyr' },
    })
    assert.equal(admin.statusCode, 200)
    assert.deepEqual(admin.json(), { isAdmin: true })

    const notAdmin = await app.inject({
      method: 'POST',
      url: '/bot/permissions',
      headers: as(OWNER),
      payload: { channel: '@other' },
    })
    assert.deepEqual(notAdmin.json(), { isAdmin: false })
  })

  it('answers isAdmin false when Telegram cannot find the channel', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/bot/permissions',
      headers: as(OWNER),
      payload: { channel: '@missing' },
    })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.json(), { isAdmin: false })
  })

  it('requires a channel for the bot permission check', async () => {
    const response = await app.inject({ method: 'POST', url: '/bot/permissions', headers: as(OWNER), payload: {} })
    assert.equal(response.statusCode, 400)
  })
})
