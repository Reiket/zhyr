import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import { TelegramApiError } from '../telegram/bot-api.js'

const BOT_TOKEN = '123:test-token'
const OWNER = { id: 1, first_name: 'Owner' }
const GUEST = { id: 2, first_name: 'Guest' }

const draft = {
  channel: '@testzhyr',
  title: 'Gate test',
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

describe('publish gate, channel info, and Twitch unlink', () => {
  let app: FastifyInstance
  let db: Database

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
      publishPost: async () => 1,
      channelInfo: async (channel) => {
        if (channel === '@missing') throw new TelegramApiError('Bad Request: chat not found')
        return { title: 'Test channel', subscribers: 4321, photo: null }
      },
    })
    await app.ready()
    await app.inject({ method: 'GET', url: '/giveaways/mine', headers: as(GUEST) })
  })

  after(() => app.close())

  it('does not let anyone join a giveaway that is not published yet', async () => {
    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${created.json().id}/checks/telegram`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 409)
    assert.equal(response.json().code, 'not_published')
  })

  it('returns the channel title and subscriber count', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/channels/info?channel=@testzhyr',
      headers: as(OWNER),
    })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.json(), { title: 'Test channel', subscribers: 4321, photoUrl: null })
  })

  it('reports an unreadable channel as 502 with the reason', async () => {
    const response = await app.inject({
      method: 'GET',
      url: '/channels/info?channel=@missing',
      headers: as(OWNER),
    })
    assert.equal(response.statusCode, 502)
    assert.equal(response.json().code, 'channel_unavailable')
    assert.equal(response.json().reason, 'Bad Request: chat not found')
  })

  it('requires a channel name for the channel info', async () => {
    const response = await app.inject({ method: 'GET', url: '/channels/info', headers: as(OWNER) })
    assert.equal(response.statusCode, 400)
  })

  it('unlinks the Twitch account', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/account/twitch/unlink',
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 204)
  })

  it('requires Telegram sign-in to unlink', async () => {
    const response = await app.inject({ method: 'POST', url: '/account/twitch/unlink' })
    assert.equal(response.statusCode, 401)
  })
})
