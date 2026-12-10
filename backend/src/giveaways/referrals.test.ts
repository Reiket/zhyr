import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { participants, users } from '../db/schema.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import { referralParam } from './referral.js'

const BOT_TOKEN = '123:test-token'
const MINI_APP_LINK = 'https://t.me/zhyrhubnia_bot/app'
const OWNER = { id: 1, first_name: 'Owner' }
const ALICE = { id: 11, first_name: 'Alice' }
const BOB = { id: 12, first_name: 'Bob' }
const CAROL = { id: 13, first_name: 'Carol' }
const DAN = { id: 14, first_name: 'Dan' }

const draft = {
  channel: '@testzhyr',
  title: 'Referral test',
  endsAt: '2099-12-01T20:00:00.000Z',
  prizes: 1,
  referral: true,
  twitchEnabled: false,
  twitchChannel: '',
  socials: [],
  text: 'Post text',
  hasImage: false,
}

// Signs in as a user, optionally launched from a referral link
function launch(user: { id: number; first_name: string }, startParam?: string) {
  return { authorization: `tma ${signInitData(user, BOT_TOKEN, undefined, startParam)}` }
}

describe('referrals', () => {
  let app: FastifyInstance
  let db: Database
  let giveawayId: number
  // Telegram ids that are subscribed to the channel
  const members = new Set<number>()

  before(async () => {
    db = await createTestDb()
    app = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: 'http://localhost:5173',
      miniAppLink: MINI_APP_LINK,
      logger: false,
      isChannelMember: async (_channel, telegramId) => members.has(telegramId),
      isBotAdmin: async () => true,
      isChannelAdmin: async () => true,
      publishPost: async () => 1,
    })
    await app.ready()

    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: launch(OWNER), payload: draft })
    giveawayId = created.json().id
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: launch(OWNER) })
    // The first signed request creates each user row
    for (const user of [ALICE, BOB, CAROL, DAN]) {
      await app.inject({ method: 'GET', url: '/giveaways/mine', headers: launch(user) })
    }
  })

  after(() => app.close())

  async function userIdOf(telegramId: number): Promise<number> {
    const [row] = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, telegramId))
    return row.id
  }

  async function telegramCheck(user: { id: number; first_name: string }, startParam?: string) {
    return app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/checks/telegram`,
      headers: launch(user, startParam),
    })
  }

  async function participationOf(user: { id: number; first_name: string }) {
    const response = await app.inject({
      method: 'GET',
      url: `/giveaways/${giveawayId}/participation`,
      headers: launch(user),
    })
    return response.json()
  }

  it('gives the owner a referral link once the owner counts as a participant', async () => {
    members.add(OWNER.id)
    await telegramCheck(OWNER)
    const participation = await participationOf(OWNER)
    const ownerId = await userIdOf(OWNER.id)
    assert.equal(participation.referralLink, `${MINI_APP_LINK}?startapp=${referralParam(giveawayId, ownerId)}`)
  })

  it('credits the referrer with one bonus ticket when a referred friend joins', async () => {
    members.add(ALICE.id)
    members.add(BOB.id)
    assert.deepEqual((await telegramCheck(ALICE)).json(), { done: true })

    const aliceId = await userIdOf(ALICE.id)
    assert.deepEqual((await telegramCheck(BOB, referralParam(giveawayId, aliceId))).json(), { done: true })

    const alice = await participationOf(ALICE)
    assert.equal(alice.referralFriends, 1)
    assert.equal(alice.referralBonus, 1)
  })

  it('does not credit the same friend twice', async () => {
    const aliceId = await userIdOf(ALICE.id)
    await telegramCheck(BOB, referralParam(giveawayId, aliceId))
    assert.equal((await participationOf(ALICE)).referralFriends, 1)
  })

  it('ignores a user’s own referral link', async () => {
    members.add(CAROL.id)
    const carolId = await userIdOf(CAROL.id)
    await telegramCheck(CAROL, referralParam(giveawayId, carolId))
    assert.equal((await participationOf(CAROL)).referralFriends, 0)
  })

  it('does not record a referral from someone who has not joined', async () => {
    members.add(DAN.id)
    // Eve has an account but never passed the Telegram check, so she is not a participant
    await app.inject({ method: 'GET', url: '/giveaways/mine', headers: launch({ id: 15, first_name: 'Eve' }) })
    const eveId = await userIdOf(15)
    await telegramCheck(DAN, referralParam(giveawayId, eveId))
    const [dan] = await db
      .select({ referredBy: participants.referredBy })
      .from(participants)
      .innerJoin(users, eq(users.id, participants.userId))
      .where(eq(users.telegramId, DAN.id))
    assert.equal(dan.referredBy, null)
  })

  it('removes the bonus when the referred friend unsubscribes', async () => {
    members.delete(BOB.id)
    assert.deepEqual((await telegramCheck(BOB)).json(), { done: false })
    assert.equal((await participationOf(ALICE)).referralFriends, 0)
  })
})
