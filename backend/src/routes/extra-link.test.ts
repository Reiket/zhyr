import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { participants, users } from '../db/schema.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'

const BOT_TOKEN = '123:test-token'
const OWNER = { id: 1, first_name: 'Owner' }
const ANN = { id: 21, first_name: 'Ann' }
const BEN = { id: 22, first_name: 'Ben' }

const draft = {
  channel: '@testzhyr',
  title: 'Extra link test',
  endsAt: '2099-12-01T20:00:00.000Z',
  prizes: 1,
  referral: false,
  twitchEnabled: false,
  twitchChannel: '',
  socials: [{ id: 1, platform: 'YouTube', url: 'https://youtube.com/@slatehub' }],
  text: 'Post text',
  hasImage: false,
}

function as(user: { id: number; first_name: string }) {
  return { authorization: `tma ${signInitData(user, BOT_TOKEN)}` }
}

describe('extra-link step', () => {
  let app: FastifyInstance
  let db: Database
  let withLinks: number
  let withoutLinks: number

  before(async () => {
    db = await createTestDb()
    app = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: 'http://localhost:5173',
      logger: false,
      isChannelMember: async () => true,
      isChannelAdmin: async () => true,
      isBotAdmin: async () => true,
      publishPost: async () => 1,
      miniAppLink: 'https://t.me/zhyrhubnia_bot/app',
    })
    await app.ready()

    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    withLinks = created.json().id
    await app.inject({ method: 'POST', url: `/giveaways/${withLinks}/publish`, headers: as(OWNER) })
    const plain = await app.inject({
      method: 'POST',
      url: '/giveaways',
      headers: as(OWNER),
      payload: { ...draft, socials: [] },
    })
    withoutLinks = plain.json().id
    await app.inject({ method: 'POST', url: `/giveaways/${withoutLinks}/publish`, headers: as(OWNER) })
    for (const user of [ANN, BEN]) {
      await app.inject({ method: 'GET', url: '/giveaways/mine', headers: as(user) })
    }
  })

  after(() => app.close())

  async function userIdOf(telegramId: number): Promise<number> {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, telegramId))
    return row.id
  }

  it('needs the Telegram step before the extra link counts', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${withLinks}/extra-link`,
      headers: as(ANN),
    })
    assert.equal(response.statusCode, 409)
    assert.equal(response.json().code, 'telegram_required')
  })

  it('saves the extra-link step after the Telegram step', async () => {
    await app.inject({ method: 'POST', url: `/giveaways/${withLinks}/checks/telegram`, headers: as(ANN) })

    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${withLinks}/extra-link`,
      headers: as(ANN),
    })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.json(), { done: true })

    const participation = await app.inject({
      method: 'GET',
      url: `/giveaways/${withLinks}/participation`,
      headers: as(ANN),
    })
    assert.equal(participation.json().extraDone, true)
  })

  it('counts the step as done for a giveaway without extra links', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${withoutLinks}/extra-link`,
      headers: as(BEN),
    })
    assert.deepEqual(response.json(), { done: true })

    const participation = await app.inject({
      method: 'GET',
      url: `/giveaways/${withoutLinks}/participation`,
      headers: as(BEN),
    })
    assert.equal(participation.json().extraDone, true)
  })

  it('only lets participants who completed the extra link win when there are links', async () => {
    const giveawayId = withLinks
    // Ben joined but never opened the link, so he is not eligible
    await db.insert(participants).values({ giveawayId, userId: await userIdOf(BEN.id), baseTickets: 1 })

    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(OWNER) })
    const winners = await app.inject({ method: 'GET', url: `/giveaways/${giveawayId}/winners`, headers: as(OWNER) })
    assert.deepEqual(
      winners.json().map((winner: { name: string }) => winner.name),
      ['Ann'],
    )
  })
})
