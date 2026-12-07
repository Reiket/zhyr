import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'

const BOT_TOKEN = '123:test-token'
const ADMIN = { id: 1, first_name: 'Admin' }
const MEMBER = { id: 2, first_name: 'Member' }

const draft = {
  channel: '@testzhyr',
  title: 'Admin only',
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

describe('only channel admins run giveaways for a channel', () => {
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
      isBotAdmin: async () => true,
      isChannelAdmin: async (_channel, telegramId) => telegramId === ADMIN.id,
      publishPost: async () => 1,
    })
    await app.ready()
  })

  after(() => app.close())

  it('lets a channel admin create a giveaway', async () => {
    const response = await app.inject({ method: 'POST', url: '/giveaways', headers: as(ADMIN), payload: draft })
    assert.equal(response.statusCode, 201)
  })

  it('refuses a user who is not an admin of the channel', async () => {
    const response = await app.inject({ method: 'POST', url: '/giveaways', headers: as(MEMBER), payload: draft })
    assert.equal(response.statusCode, 403)
    assert.equal(response.json().code, 'not_channel_admin')
  })

  it('refuses to publish for a user who is not an admin of the channel', async () => {
    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(ADMIN), payload: draft })
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${created.json().id}/publish`,
      headers: as(MEMBER),
    })
    // Not the owner, so the owner check answers first
    assert.equal(response.statusCode, 404)
  })

  it('refuses to publish when the admin rights were removed after the giveaway was created', async () => {
    const adminAppWithoutRights = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: 'http://localhost:5173',
      miniAppLink: 'https://t.me/zhyrhubnia_bot/app',
      logger: false,
      isChannelMember: async () => true,
      isBotAdmin: async () => true,
      isChannelAdmin: async () => false,
      publishPost: async () => 1,
    })
    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(ADMIN), payload: draft })
    const response = await adminAppWithoutRights.inject({
      method: 'POST',
      url: `/giveaways/${created.json().id}/publish`,
      headers: as(ADMIN),
    })
    assert.equal(response.statusCode, 403)
    await adminAppWithoutRights.close()
  })
})
