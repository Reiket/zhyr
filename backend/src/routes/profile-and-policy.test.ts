import assert from 'node:assert/strict'
import { after, afterEach, before, describe, it, mock } from 'node:test'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import { createBotChannelInfoFetcher } from '../telegram/bot-api.js'

const BOT_TOKEN = '123:test-token'
const FRONTEND = 'https://clients-avoiding-diffs-estimate.trycloudflare.com'
const OWNER = { id: 1, first_name: 'Owner', username: 'owner_name' }

const draft = {
  channel: '@testzhyr',
  title: 'Policy test',
  endsAt: '2099-12-01T20:00:00.000Z',
  prizes: 1,
  referral: false,
  twitchEnabled: false,
  twitchChannel: '',
  socials: [],
  text: 'Post text',
  hasImage: false,
}

function as(user: { id: number; first_name: string; username?: string }) {
  return { authorization: `tma ${signInitData(user, BOT_TOKEN)}` }
}

describe('profile, end dates, CORS, and channel photo', () => {
  let app: FastifyInstance
  let db: Database

  before(async () => {
    db = await createTestDb()
    app = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: FRONTEND,
      logger: false,
      isChannelMember: async () => true,
      isChannelAdmin: async () => true,
      isBotAdmin: async () => true,
      publishPost: async () => 1,
    })
    await app.ready()
  })

  after(() => app.close())

  it('returns the signed-in user’s name, handle, and member number', async () => {
    const response = await app.inject({ method: 'GET', url: '/me', headers: as(OWNER) })
    assert.equal(response.statusCode, 200)
    const profile = response.json()
    assert.equal(profile.name, 'Owner')
    assert.equal(profile.handle, '@owner_name')
    assert.equal(profile.memberNumber, 1)
  })

  it('requires sign-in for the profile', async () => {
    const response = await app.inject({ method: 'GET', url: '/me' })
    assert.equal(response.statusCode, 401)
  })

  it('rejects a new giveaway whose end date has already passed', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/giveaways',
      headers: as(OWNER),
      payload: { ...draft, endsAt: '2001-01-01T00:00:00.000Z' },
    })
    assert.equal(response.statusCode, 400)
  })

  it('rejects moving an end date into the past', async () => {
    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    const response = await app.inject({
      method: 'PATCH',
      url: `/giveaways/${created.json().id}`,
      headers: as(OWNER),
      payload: { endsAt: '2001-01-01T00:00:00.000Z' },
    })
    assert.equal(response.statusCode, 400)
  })

  it('allows the browser to send PATCH for edits (CORS preflight)', async () => {
    const response = await app.inject({
      method: 'OPTIONS',
      url: '/giveaways/1',
      headers: {
        origin: FRONTEND,
        'access-control-request-method': 'PATCH',
        'access-control-request-headers': 'authorization,content-type',
      },
    })
    assert.equal(response.headers['access-control-allow-origin'], FRONTEND)
    assert.match(String(response.headers['access-control-allow-methods']), /PATCH/)
  })
})

describe('channel photo', () => {
  afterEach(() => mock.restoreAll())

  it('returns the channel photo bytes, so the bot token stays on the server', async () => {
    mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('/file/bot')) {
        return new Response(new Uint8Array([1, 2, 3]), { status: 200 })
      }
      const method = url.split('/').pop() ?? ''
      const responses: Record<string, unknown> = {
        getChat: { ok: true, result: { title: 'With photo', photo: { big_file_id: 'file-1' } } },
        getChatMemberCount: { ok: true, result: 7 },
        getFile: { ok: true, result: { file_path: 'photos/file_1.jpg' } },
      }
      return new Response(JSON.stringify(responses[method]), { status: 200 })
    })

    const info = await createBotChannelInfoFetcher(BOT_TOKEN)('@with_photo')
    assert.deepEqual(info.photo?.data, Buffer.from([1, 2, 3]))
    assert.equal(info.photo?.mimeType, 'image/jpeg')
  })
})
