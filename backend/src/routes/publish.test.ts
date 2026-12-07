import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import { TelegramApiError, type PostPublisher } from '../telegram/bot-api.js'

const BOT_TOKEN = '123:test-token'
const MINI_APP_LINK = 'https://t.me/zhyrhubnia_bot/app'
const OWNER = { id: 1, first_name: 'Owner' }
const OTHER = { id: 2, first_name: 'Other' }

const draft = {
  channel: '@testzhyr',
  title: 'Publish test',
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

describe('publishing a giveaway', () => {
  let app: FastifyInstance
  let db: Database
  const posts: Parameters<PostPublisher>[0][] = []
  let failNextPost = false

  // Records posts instead of calling Telegram
  const fakePublisher: PostPublisher = async (post) => {
    if (failNextPost) {
      failNextPost = false
      throw new TelegramApiError('Forbidden: bot is not a member of the channel chat')
    }
    posts.push(post)
    return 500 + posts.length
  }

  before(async () => {
    db = await createTestDb()
    app = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: 'http://localhost:5173',
      miniAppLink: MINI_APP_LINK,
      logger: false,
      isChannelMember: async () => true,
      isChannelAdmin: async () => true,
      isBotAdmin: async () => true,
      publishPost: fakePublisher,
    })
    await app.ready()
  })

  after(() => app.close())

  async function createGiveaway(): Promise<number> {
    const response = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    return response.json().id
  }

  it('posts a text post with a join button that opens the giveaway', async () => {
    const giveawayId = await createGiveaway()
    const response = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })

    assert.equal(response.statusCode, 200)
    assert.equal(posts.length, 1)
    assert.equal(posts[0].channel, '@testzhyr')
    assert.equal(posts[0].text, 'Post text')
    assert.equal(posts[0].buttonUrl, `${MINI_APP_LINK}?startapp=join_${giveawayId}`)
    assert.equal(posts[0].image, null)
  })

  it('does not post twice', async () => {
    const giveawayId = await createGiveaway()
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
    const again = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })

    assert.equal(again.statusCode, 200)
    assert.equal(posts.filter((post) => post.buttonUrl.endsWith(`join_${giveawayId}`)).length, 1)
  })

  it('posts the uploaded image with the text when one was added', async () => {
    const giveawayId = await createGiveaway()
    const bytes = Buffer.from([137, 80, 78, 71])
    const upload = await app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/image`,
      headers: { ...as(OWNER), 'content-type': 'image/png' },
      payload: bytes,
    })
    assert.equal(upload.statusCode, 204)

    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
    const post = posts.find((item) => item.buttonUrl.endsWith(`join_${giveawayId}`))
    assert.ok(post?.image)
    assert.equal(post.image.type, 'image/png')
    // PGlite returns a Uint8Array, the pg driver a Buffer; compare the bytes, not the type
    assert.deepEqual(Buffer.from(post.image.data), bytes)
  })

  it('only lets the owner upload an image or publish', async () => {
    const giveawayId = await createGiveaway()
    const upload = await app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/image`,
      headers: { ...as(OTHER), 'content-type': 'image/jpeg' },
      payload: Buffer.from([1, 2]),
    })
    assert.equal(upload.statusCode, 404)

    const publish = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OTHER) })
    assert.equal(publish.statusCode, 404)
  })

  it('rejects images larger than 5 MB', async () => {
    const giveawayId = await createGiveaway()
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/image`,
      headers: { ...as(OWNER), 'content-type': 'image/png' },
      payload: Buffer.alloc(5 * 1024 * 1024 + 1),
    })
    assert.equal(response.statusCode, 413)
  })

  it('does not accept an image after the post is published', async () => {
    const giveawayId = await createGiveaway()
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/image`,
      headers: { ...as(OWNER), 'content-type': 'image/png' },
      payload: Buffer.from([1]),
    })
    assert.equal(response.statusCode, 409)
  })

  it('reports a failed post and leaves the giveaway unpublished so it can be retried', async () => {
    const giveawayId = await createGiveaway()
    failNextPost = true
    const failed = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
    assert.equal(failed.statusCode, 502)
    assert.equal(failed.json().code, 'post_failed')

    const retried = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
    assert.equal(retried.statusCode, 200)
  })

  it('refuses to publish when the Mini App link is not configured', async () => {
    const unconfigured = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: 'http://localhost:5173',
      logger: false,
      isChannelMember: async () => true,
      isChannelAdmin: async () => true,
      isBotAdmin: async () => true,
      publishPost: fakePublisher,
    })
    const giveawayId = await createGiveaway()
    const response = await unconfigured.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/publish`,
      headers: as(OWNER),
    })
    assert.equal(response.statusCode, 503)
    await unconfigured.close()
  })
})
