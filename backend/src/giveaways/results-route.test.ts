import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { participants, users } from '../db/schema.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import { TelegramApiError, type PostPublisher, type ResultsPost, type ResultsPoster } from '../telegram/bot-api.js'
import { publishPendingResults } from './results.js'
import { syncParticipant } from './qualification.js'

const BOT_TOKEN = '123:test-token'
const OWNER = { id: 1, first_name: 'Owner' }
const ANN = { id: 31, first_name: 'Ann' }
const BEN = { id: 32, first_name: 'Ben' }

const draft = {
  channel: '@testzhyr',
  title: 'Results test',
  endsAt: '2099-12-01T20:00:00.000Z',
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

describe('announcing results in the channel', () => {
  let app: FastifyInstance
  let db: Database
  let nextMessageId = 700
  const results: ResultsPost[] = []
  let failNextResults = false

  const fakePublisher: PostPublisher = async () => nextMessageId++
  const fakeResults: ResultsPoster = async (post) => {
    if (failNextResults) {
      failNextResults = false
      throw new TelegramApiError('Forbidden: bot was blocked')
    }
    results.push(post)
  }

  before(async () => {
    db = await createTestDb()
    app = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: 'http://localhost:5173',
      miniAppLink: 'https://t.me/zhyrhubnia_bot/app',
      logger: false,
      isChannelMember: async () => true,
      isChannelAdmin: async () => true,
      isBotAdmin: async () => true,
      publishPost: fakePublisher,
      postResults: fakeResults,
    })
    await app.ready()
    for (const user of [ANN, BEN]) {
      await app.inject({ method: 'GET', url: '/giveaways/mine', headers: as(user) })
    }
  })

  after(() => app.close())

  async function createPublishedGiveaway(): Promise<number> {
    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    const giveawayId = created.json().id
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
    return giveawayId
  }

  async function addParticipant(giveawayId: number, telegramId: number) {
    const [user] = await db.select({ id: users.id }).from(users).where(eq(users.telegramId, telegramId))
    await db.insert(participants).values({ giveawayId, userId: user.id, baseTickets: 1, telegramDone: true })
    await syncParticipant(db, giveawayId, user.id)
  }

  function finish(giveawayId: number) {
    return app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/finish`, headers: as(OWNER) })
  }

  it('posts the winners as a reply under the giveaway post', async () => {
    const giveawayId = await createPublishedGiveaway()
    await addParticipant(giveawayId, ANN.id)

    assert.equal((await finish(giveawayId)).statusCode, 200)
    assert.equal(results.length, 1)
    assert.equal(results[0].channel, '@testzhyr')
    assert.equal(results[0].replyToMessageId, 700)
    assert.equal(results[0].buttonUrl, `https://t.me/zhyrhubnia_bot/app?startapp=results_${giveawayId}`)
    assert.ok(results[0].html.includes('Ann'))
    assert.ok(results[0].html.includes('🥇 1 місце'))
  })

  it('does not announce the same results twice', async () => {
    const giveawayId = await createPublishedGiveaway()
    await addParticipant(giveawayId, ANN.id)
    await finish(giveawayId)
    await finish(giveawayId)

    assert.equal(results.filter((post) => post.replyToMessageId === 701).length, 1)
  })

  it('keeps a giveaway finished when the results cannot be posted, and retries them later', async () => {
    const giveawayId = await createPublishedGiveaway()
    await addParticipant(giveawayId, BEN.id)

    failNextResults = true
    const response = await finish(giveawayId)
    assert.equal(response.statusCode, 200)
    assert.equal(response.json().active, false)
    assert.equal(results.filter((post) => post.replyToMessageId === 702).length, 0)

    const errors: unknown[] = []
    await publishPendingResults(db, fakeResults, (error) => errors.push(error))
    assert.equal(errors.length, 0)
    assert.equal(results.filter((post) => post.replyToMessageId === 702).length, 1)
  })

  it('announces nothing for a giveaway that was never published', async () => {
    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    const giveawayId = created.json().id
    const before = results.length

    await finish(giveawayId)
    assert.equal(results.length, before)
  })
})
