import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import {
  buildAuthorizeUrl,
  exchangeCode,
  fetchCurrentUser,
  isFollowingChannel,
  refreshAccessToken,
  TwitchApiError,
  TwitchAuthError,
  type TwitchConfig,
} from './oauth.js'

const CONFIG: TwitchConfig = {
  clientId: 'test-client',
  clientSecret: 'test-secret',
  redirectUri: 'http://localhost:3000/auth/twitch/callback',
  encryptionKey: Buffer.alloc(32, 7),
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
}

describe('buildAuthorizeUrl', () => {
  it('asks for a code with the follows scope and the state', () => {
    const url = new URL(buildAuthorizeUrl(CONFIG, 'signed-state'))
    assert.equal(url.origin + url.pathname, 'https://id.twitch.tv/oauth2/authorize')
    assert.equal(url.searchParams.get('client_id'), 'test-client')
    assert.equal(url.searchParams.get('redirect_uri'), CONFIG.redirectUri)
    assert.equal(url.searchParams.get('response_type'), 'code')
    assert.equal(url.searchParams.get('scope'), 'user:read:follows')
    assert.equal(url.searchParams.get('state'), 'signed-state')
  })
})

describe('Twitch API calls', () => {
  afterEach(() => mock.restoreAll())

  it('exchanges a code for an access and refresh token', async () => {
    mock.method(globalThis, 'fetch', async () => json({ access_token: 'a', refresh_token: 'r' }))
    assert.deepEqual(await exchangeCode(CONFIG, 'code'), { accessToken: 'a', refreshToken: 'r' })
  })

  it('refreshes with the rotated refresh token', async () => {
    mock.method(globalThis, 'fetch', async () => json({ access_token: 'a2', refresh_token: 'r2' }))
    assert.deepEqual(await refreshAccessToken(CONFIG, 'r1'), { accessToken: 'a2', refreshToken: 'r2' })
  })

  it('throws TwitchAuthError when Twitch rejects the refresh token', async () => {
    mock.method(globalThis, 'fetch', async () => new Response('{}', { status: 400 }))
    await assert.rejects(refreshAccessToken(CONFIG, 'revoked'), TwitchAuthError)
  })

  it('reads the current user', async () => {
    mock.method(globalThis, 'fetch', async () => json({ data: [{ id: '555', login: 'streamer' }] }))
    assert.deepEqual(await fetchCurrentUser(CONFIG, 'a'), { id: '555', login: 'streamer' })
  })

  it('reports following when Twitch returns the channel', async () => {
    mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('/helix/users?login=slatehub_')) return json({ data: [{ id: '999', login: 'slatehub_' }] })
      return json({ data: [{ broadcaster_login: 'slatehub_' }] })
    })
    assert.equal(await isFollowingChannel(CONFIG, 'a', '555', 'slatehub_'), true)
  })

  it('reports not following when Twitch returns no channel', async () => {
    mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const url = String(input)
      if (url.includes('/helix/users?login=slatehub_')) return json({ data: [{ id: '999', login: 'slatehub_' }] })
      return json({ data: [] })
    })
    assert.equal(await isFollowingChannel(CONFIG, 'a', '555', 'slatehub_'), false)
  })

  it('throws when the channel login does not exist', async () => {
    mock.method(globalThis, 'fetch', async () => json({ data: [] }))
    await assert.rejects(isFollowingChannel(CONFIG, 'a', '555', 'no-such-channel'), TwitchApiError)
  })

  it('retries once when Twitch is briefly unavailable', async () => {
    let calls = 0
    mock.method(globalThis, 'fetch', async () => {
      calls += 1
      return calls === 1 ? new Response('busy', { status: 503 }) : json({ data: [{ id: '555', login: 'streamer' }] })
    })
    assert.deepEqual(await fetchCurrentUser(CONFIG, 'a'), { id: '555', login: 'streamer' })
    assert.equal(calls, 2)
  })
})
