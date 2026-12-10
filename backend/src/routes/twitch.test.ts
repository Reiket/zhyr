import assert from 'node:assert/strict'
import { afterEach, after, before, describe, it, mock } from 'node:test'
import { eq } from 'drizzle-orm'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { users } from '../db/schema.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import type { TwitchConfig } from '../twitch/oauth.js'

const BOT_TOKEN = '123:test-token'
const FRONTEND_URL = 'http://localhost:5173'
const OWNER = { id: 1, first_name: 'Owner' }
const GUEST = { id: 2, first_name: 'Guest' }
const TWITCH_CHANNEL = 'slatehub_'
const TWITCH: TwitchConfig = {
  clientId: 'test-client',
  clientSecret: 'test-secret',
  redirectUri: 'http://localhost:3000/auth/twitch/callback',
  encryptionKey: Buffer.alloc(32, 7),
}

const draft = {
  channel: '@testzhyr',
  title: 'Twitch check',
  endsAt: '2099-12-01T20:00:00.000Z',
  prizes: 1,
  referral: false,
  twitchEnabled: false,
  twitchChannel: '',
  socials: [],
  text: 'Post text',
  hasImage: false,
}
const draftWithTwitch = { ...draft, twitchEnabled: true, twitchChannel: TWITCH_CHANNEL }

function as(user: { id: number; first_name: string }) {
  return { authorization: `tma ${signInitData(user, BOT_TOKEN)}` }
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

// Stands in for Twitch's OAuth and Helix endpoints
function mockTwitch({ tokenStatus = 200, follows = true }: { tokenStatus?: number; follows?: boolean } = {}) {
  mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const url = new URL(String(input))
    if (url.origin + url.pathname === 'https://id.twitch.tv/oauth2/token') {
      if (tokenStatus !== 200) return new Response('{}', { status: tokenStatus })
      return json({ access_token: 'access-token', refresh_token: 'refresh-token-next' })
    }
    if (url.pathname === '/helix/users') {
      // With ?login= it looks up the channel; without it, it returns the current user
      return url.searchParams.get('login')
        ? json({ data: [{ id: '999', login: TWITCH_CHANNEL }] })
        : json({ data: [{ id: '555', login: 'streamer' }] })
    }
    if (url.pathname === '/helix/channels/followed') {
      return json({ data: follows ? [{ broadcaster_login: TWITCH_CHANNEL }] : [] })
    }
    return new Response('unexpected', { status: 500 })
  })
}

describe('Twitch routes', () => {
  let app: FastifyInstance
  let db: Database
  let giveawayId: number
  let twitchGiveawayId: number
  let state: string

  before(async () => {
    db = await createTestDb()
    app = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: FRONTEND_URL,
      frontendUrl: FRONTEND_URL,
      twitch: TWITCH,
      logger: false,
      isChannelMember: async () => true,
      isChannelAdmin: async () => true,
      publishPost: async () => 1,
      miniAppLink: 'https://t.me/zhyrhubnia_bot/app',
    })
    await app.ready()

    const created = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    giveawayId = created.json().id
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })
    const withTwitch = await app.inject({
      method: 'POST',
      url: '/giveaways',
      headers: as(OWNER),
      payload: draftWithTwitch,
    })
    twitchGiveawayId = withTwitch.json().id
    await app.inject({ method: 'POST', url: `/giveaways/${twitchGiveawayId}/publish`, headers: as(OWNER) })
  })

  after(() => app.close())

  afterEach(() => mock.restoreAll())

  it('returns 503 when Twitch credentials are not configured', async () => {
    const unconfigured = buildApp({
      db,
      telegramBotToken: BOT_TOKEN,
      corsOrigin: FRONTEND_URL,
      logger: false,
      isChannelMember: async () => true,
      isChannelAdmin: async () => true,
    })
    const response = await unconfigured.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/twitch`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 503)
    await unconfigured.close()
  })

  it('requires Telegram auth to start linking', async () => {
    const response = await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/twitch` })
    assert.equal(response.statusCode, 401)
  })

  it('returns a Twitch authorize URL carrying a state for the user', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/twitch`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 200)

    const url = new URL(response.json().url)
    assert.equal(url.origin + url.pathname, 'https://id.twitch.tv/oauth2/authorize')
    state = url.searchParams.get('state') ?? ''
    assert.notEqual(state, '')
  })

  it('returns 404 for linking on an unknown giveaway', async () => {
    const response = await app.inject({ method: 'POST', url: '/giveaways/999999/twitch', headers: as(GUEST) })
    assert.equal(response.statusCode, 404)
  })

  it('saves the Twitch login and token on success and redirects to the frontend', async () => {
    mockTwitch()
    const response = await app.inject({
      method: 'GET',
      url: `/auth/twitch/callback?code=abc&state=${encodeURIComponent(state)}`,
    })
    assert.equal(response.statusCode, 302)
    assert.equal(response.headers.location, `${FRONTEND_URL}?giveaway=${giveawayId}&twitch=linked`)

    const [guest] = await db.select().from(users).where(eq(users.telegramId, GUEST.id))
    assert.equal(guest.twitchLogin, 'streamer')
    assert.equal(guest.twitchId, '555')
    assert.ok(guest.twitchRefreshToken)
    assert.ok(!guest.twitchRefreshToken?.includes('refresh-token-next'), 'refresh token must be stored encrypted')
  })

  it('shows the linked Twitch login in participation', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/giveaways/${giveawayId}/participation`,
      headers: as(GUEST),
    })
    assert.equal(response.json().twitchLogin, 'streamer')
  })

  it('rejects a callback with an invalid state', async () => {
    const response = await app.inject({ method: 'GET', url: '/auth/twitch/callback?code=abc&state=forged' })
    assert.equal(response.statusCode, 400)
  })

  it('redirects with denied when the user refuses access', async () => {
    const response = await app.inject({
      method: 'GET',
      url: `/auth/twitch/callback?error=access_denied&state=${encodeURIComponent(state)}`,
    })
    assert.equal(response.statusCode, 302)
    assert.equal(response.headers.location, `${FRONTEND_URL}?giveaway=${giveawayId}&twitch=denied`)
  })

  it('redirects with error when Twitch rejects the code', async () => {
    mockTwitch({ tokenStatus: 400 })
    const response = await app.inject({
      method: 'GET',
      url: `/auth/twitch/callback?code=bad&state=${encodeURIComponent(state)}`,
    })
    assert.equal(response.statusCode, 302)
    assert.equal(response.headers.location, `${FRONTEND_URL}?giveaway=${giveawayId}&twitch=error`)
  })

  it('needs a Telegram-checked participant before the Twitch check', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${twitchGiveawayId}/checks/twitch`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 409)
  })

  it('needs a linked Twitch account before the Twitch check', async () => {
    await app.inject({ method: 'POST', url: `/giveaways/${twitchGiveawayId}/checks/telegram`, headers: as(OWNER) })
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${twitchGiveawayId}/checks/twitch`,
      headers: as(OWNER),
    })
    assert.equal(response.statusCode, 400)
  })

  it('marks a user done when they follow the channel and rotates the stored token', async () => {
    await app.inject({ method: 'POST', url: `/giveaways/${twitchGiveawayId}/checks/telegram`, headers: as(GUEST) })
    const [before] = await db.select().from(users).where(eq(users.telegramId, GUEST.id))

    mockTwitch({ follows: true })
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${twitchGiveawayId}/checks/twitch`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 200)
    assert.deepEqual(response.json(), { done: true })

    const [after] = await db.select().from(users).where(eq(users.telegramId, GUEST.id))
    assert.notEqual(after.twitchRefreshToken, before.twitchRefreshToken)

    const participation = await app.inject({
      method: 'GET',
      url: `/giveaways/${twitchGiveawayId}/participation`,
      headers: as(GUEST),
    })
    assert.equal(participation.json().twitchDone, true)
  })

  it('leaves the user not done when they do not follow the channel', async () => {
    mockTwitch({ follows: false })
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${twitchGiveawayId}/checks/twitch`,
      headers: as(GUEST),
    })
    assert.deepEqual(response.json(), { done: false })

    const participation = await app.inject({
      method: 'GET',
      url: `/giveaways/${twitchGiveawayId}/participation`,
      headers: as(GUEST),
    })
    assert.equal(participation.json().twitchDone, false)
  })

  it('counts giveaways without a Twitch requirement as done', async () => {
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${giveawayId}/checks/twitch`,
      headers: as(GUEST),
    })
    assert.deepEqual(response.json(), { done: true })
  })

  it('clears the link when Twitch rejects the stored token', async () => {
    mockTwitch({ tokenStatus: 400 })
    const response = await app.inject({
      method: 'POST',
      url: `/giveaways/${twitchGiveawayId}/checks/twitch`,
      headers: as(GUEST),
    })
    assert.equal(response.statusCode, 409)
    assert.equal(response.json().message, 'Twitch link expired, link again')

    const [guest] = await db.select().from(users).where(eq(users.telegramId, GUEST.id))
    assert.equal(guest.twitchRefreshToken, null)
    assert.equal(guest.twitchLogin, null)
  })

  it('drops a qualified participant from the count when they link a different Twitch account', async () => {
    const relink = async () => {
      const start = await app.inject({ method: 'POST', url: `/giveaways/${twitchGiveawayId}/twitch`, headers: as(GUEST) })
      return new URL(start.json().url).searchParams.get('state') ?? ''
    }

    mockTwitch({ follows: true })
    await app.inject({ method: 'GET', url: `/auth/twitch/callback?code=abc&state=${encodeURIComponent(await relink())}` })
    await app.inject({ method: 'POST', url: `/giveaways/${twitchGiveawayId}/checks/twitch`, headers: as(GUEST) })

    const qualified = await app.inject({ method: 'GET', url: `/giveaways/${twitchGiveawayId}`, headers: as(OWNER) })
    assert.equal(qualified.json().participantsCount, 1)

    await app.inject({ method: 'GET', url: `/auth/twitch/callback?code=abc&state=${encodeURIComponent(await relink())}` })

    const participation = await app.inject({
      method: 'GET',
      url: `/giveaways/${twitchGiveawayId}/participation`,
      headers: as(GUEST),
    })
    assert.equal(participation.json().twitchDone, false)
    assert.equal(participation.json().baseTickets, 0)

    const details = await app.inject({ method: 'GET', url: `/giveaways/${twitchGiveawayId}`, headers: as(OWNER) })
    assert.equal(details.json().participantsCount, 0)
  })
})
