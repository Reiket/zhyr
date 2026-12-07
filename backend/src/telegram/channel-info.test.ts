import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { createBotAdminChecker, createBotChannelAdminChecker, createBotChannelInfoFetcher } from './bot-api.js'

const BOT_TOKEN = '123:test-token'

// Routes by Telegram method name
function mockBotApi(responses: Record<string, unknown>) {
  const calls: string[] = []
  mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
    const method = String(input).split('/').pop() ?? ''
    calls.push(method)
    return new Response(JSON.stringify(responses[method]), { status: 200 })
  })
  return calls
}

describe('bot can post', () => {
  afterEach(() => mock.restoreAll())

  it('is false for an administrator without the right to post', async () => {
    mockBotApi({
      getMe: { ok: true, result: { id: 9001 } },
      getChatMember: { ok: true, result: { status: 'administrator', can_post_messages: false } },
    })
    assert.equal(await createBotAdminChecker(BOT_TOKEN)('@testzhyr'), false)
  })

  it('is true for an administrator who can post', async () => {
    mockBotApi({
      getMe: { ok: true, result: { id: 9001 } },
      getChatMember: { ok: true, result: { status: 'administrator', can_post_messages: true } },
    })
    assert.equal(await createBotAdminChecker(BOT_TOKEN)('@testzhyr'), true)
  })
})

describe('channel info', () => {
  afterEach(() => mock.restoreAll())

  it('returns the title and subscriber count', async () => {
    mockBotApi({
      getChat: { ok: true, result: { title: 'Test channel' } },
      getChatMemberCount: { ok: true, result: 1234 },
    })
    assert.deepEqual(await createBotChannelInfoFetcher(BOT_TOKEN)('@testzhyr'), {
      title: 'Test channel',
      subscribers: 1234,
      photo: null,
    })
  })

  it('caches the result so repeated previews do not call Telegram again', async () => {
    const fetcher = createBotChannelInfoFetcher(BOT_TOKEN)
    const calls = mockBotApi({
      getChat: { ok: true, result: { title: 'Cached' } },
      getChatMemberCount: { ok: true, result: 5 },
    })
    await fetcher('@cached_channel')
    await fetcher('@cached_channel')
    assert.equal(calls.length, 2)
  })

  it('throws with Telegram’s description for an unknown channel', async () => {
    mockBotApi({ getChat: { ok: false, description: 'Bad Request: chat not found' } })
    await assert.rejects(createBotChannelInfoFetcher(BOT_TOKEN)('@missing_channel'), /chat not found/)
  })
})

describe('channel admin check', () => {
  afterEach(() => mock.restoreAll())

  it('is true for the channel creator and administrators', async () => {
    const isChannelAdmin = createBotChannelAdminChecker(BOT_TOKEN)
    for (const status of ['creator', 'administrator']) {
      mockBotApi({ getChatMember: { ok: true, result: { status } } })
      assert.equal(await isChannelAdmin('@testzhyr', 7), true, status)
    }
  })

  it('is false for members and users who left the channel', async () => {
    const isChannelAdmin = createBotChannelAdminChecker(BOT_TOKEN)
    for (const status of ['member', 'left']) {
      mockBotApi({ getChatMember: { ok: true, result: { status } } })
      assert.equal(await isChannelAdmin('@testzhyr', 7), false, status)
    }
  })
})
