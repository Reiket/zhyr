import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { giveaways, participants, users } from '../db/schema.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import { finishDueGiveaways } from './finish.js'
import { syncParticipant } from './qualification.js'

const BOT_TOKEN = '123:test-token'
const OWNER = { id: 1, first_name: 'Owner' }
const PLAYERS = [
  { id: 11, first_name: 'A' },
  { id: 12, first_name: 'B' },
  { id: 13, first_name: 'C' },
]
const FUTURE = '2099-12-01T20:00:00.000Z'
const PAST = '2001-01-01T00:00:00.000Z'

const draft = {
  channel: '@testzhyr',
  title: 'Draw test',
  endsAt: FUTURE,
  prizes: 1,
  referral: false,
  twitchEnabled: false,
  twitchChannel: '',
  socials: [],
  text: 'Post text',
  hasImage: false,
}

function as(user: { id: number; first_name: string }) {
  return { authorization: `tma ${signInitData(user, BOT_TOKEN)}` }
}

describe('giveaway finish and winner draw', () => {
  let app: FastifyInstance
  let db: Database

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

    // The first signed request creates each user row
    for (const user of [OWNER, ...PLAYERS]) {
      await app.inject({ method: 'GET', url: '/giveaways/mine', headers: as(user) })
    }
  })

  after(() => app.close())

  async function userIdOf(telegramId: number): Promise<number> {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, telegramId))
    return row.id
  }

  async function createGiveaway(overrides: Partial<typeof draft>): Promise<number> {
    const response = await app.inject({
      method: 'POST',
      url: '/giveaways',
      headers: as(OWNER),
      payload: { ...draft, ...overrides },
    })
    return response.json().id
  }

  async function expireInDatabase(giveawayId: number) {
    await db.update(giveaways).set({ endsAt: new Date(PAST) }).where(eq(giveaways.id, giveawayId))
  }

  async function addParticipant(giveawayId: number, player: (typeof PLAYERS)[number], values = {}) {
    const userId = await userIdOf(player.id)
    await db.insert(participants).values({ giveawayId, userId, baseTickets: 1, telegramDone: true, ...values })
    await syncParticipant(db, giveawayId, userId)
  }

  async function winnersOf(giveawayId: number) {
    const response = await app.inject({
      method: 'GET',
      url: `/giveaways/${giveawayId}/winners`,
      headers: as(OWNER),
    })
    assert.equal(response.statusCode, 200)
    return response.json()
  }

  it('draws one winner per prize, in place order', async () => {
    const giveawayId = await createGiveaway({ prizes: 2 })
    await addParticipant(giveawayId, PLAYERS[0], { baseTickets: 1 })
    await addParticipant(giveawayId, PLAYERS[1], { baseTickets: 2 })
    await addParticipant(giveawayId, PLAYERS[2], { baseTickets: 3 })

    const finish = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(OWNER) })
    assert.equal(finish.statusCode, 200)
    assert.equal(finish.json().active, false)

    const winners = await winnersOf(giveawayId)
    assert.deepEqual(
      winners.map((winner: { place: number }) => winner.place),
      [1, 2],
    )
    const names = PLAYERS.map((player) => player.first_name)
    assert.ok(winners.every((winner: { name: string }) => names.includes(winner.name)))
    assert.notEqual(winners[0].name, winners[1].name)
  })

  it('keeps the same winners when the giveaway is finished again', async () => {
    const giveawayId = await createGiveaway({ prizes: 1 })
    await addParticipant(giveawayId, PLAYERS[0])
    await addParticipant(giveawayId, PLAYERS[1])

    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(OWNER) })
    const first = await winnersOf(giveawayId)

    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(OWNER) })
    assert.deepEqual(await winnersOf(giveawayId), first)
  })

  it('only lets Twitch-checked participants win when Twitch is required', async () => {
    const giveawayId = await createGiveaway({
      prizes: 3,
      twitchEnabled: true,
      twitchChannel: 'slatehub_',
    })
    await addParticipant(giveawayId, PLAYERS[0], { twitchDone: true })
    await addParticipant(giveawayId, PLAYERS[1], { twitchDone: false })
    await addParticipant(giveawayId, PLAYERS[2], { twitchDone: false })

    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(OWNER) })
    const winners = await winnersOf(giveawayId)
    assert.deepEqual(
      winners.map((winner: { name: string }) => winner.name),
      ['A'],
    )
  })

  it('finishes giveaways whose deadline has passed', async () => {
    const giveawayId = await createGiveaway({ prizes: 1 })
    await expireInDatabase(giveawayId)
    await addParticipant(giveawayId, PLAYERS[0])

    const finished = await finishDueGiveaways(db)
    assert.ok(finished >= 1)

    const [row] = await db.select({ active: giveaways.active }).from(giveaways).where(eq(giveaways.id, giveawayId))
    assert.equal(row.active, false)
    assert.equal((await winnersOf(giveawayId)).length, 1)
  })

  it('rejects Telegram checks once the deadline has passed', async () => {
    const giveawayId = await createGiveaway({})
    await expireInDatabase(giveawayId)
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/checks/telegram`,
      headers: as(PLAYERS[1]),
    })
    assert.equal(response.statusCode, 409)
    assert.equal(response.json().code, 'giveaway_finished')
  })

  it('has no winners when nobody joined', async () => {
    const giveawayId = await createGiveaway({ prizes: 2 })
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(OWNER) })
    assert.deepEqual(await winnersOf(giveawayId), [])
  })
})
