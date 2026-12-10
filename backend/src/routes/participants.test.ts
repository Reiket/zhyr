import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { participants, users } from '../db/schema.js'
import { syncParticipant } from '../giveaways/qualification.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'

const BOT_TOKEN = '123:test-token'
const OWNER = { id: 1, first_name: 'Owner' }
const GUEST = { id: 2, first_name: 'Guest' }
const PLAYER = { id: 3, first_name: 'Player' }

const draft = {
  channel: '@testzhyr',
  title: 'Organizer list',
  endsAt: '2099-12-01T20:00:00.000Z',
  prizes: 1,
  referral: true,
  twitchEnabled: false,
  twitchChannel: '',
  socials: [],
  text: 'Post text',
  hasImage: false,
}

function as(user: { id: number; first_name: string }) {
  return { authorization: `tma ${signInitData(user, BOT_TOKEN)}` }
}

describe('organizer participants list', () => {
  let app: FastifyInstance
  let db: Database
  let giveawayId: number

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
    })
    await app.ready()

    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    giveawayId = created.json().id
    for (const user of [GUEST, PLAYER]) {
      await app.inject({ method: 'GET', url: '/giveaways/mine', headers: as(user) })
    }

    const [player] = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, PLAYER.id))
    await db.insert(participants).values({ giveawayId, userId: player.id, baseTickets: 1, referralTickets: 2, telegramDone: true })
    await syncParticipant(db, giveawayId, player.id)
  })

  after(() => app.close())

  it('lists participants with their base and referral tickets for the owner', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/giveaways/${giveawayId}/participants`,
      headers: as(OWNER),
    })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.json(), [{ handle: '', name: 'Player', base: 1, referrals: 2 }])
  })

  it('hides the list from anyone who is not the owner', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/giveaways/${giveawayId}/participants`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 404)
  })
})
