import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { createBotAdminChecker, createBotMembershipChecker, TelegramApiError } from './bot-api.js'

const BOT_TOKEN = '123:test-token'

function mockTelegram(body: unknown) {
  mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(body), { status: 200 }))
}

describe('createBotMembershipChecker', () => {
  afterEach(() => mock.restoreAll())

  it('treats member, administrator, and creator as subscribed', async () => {
    const isMember = createBotMembershipChecker(BOT_TOKEN)
    for (const status of ['member', 'administrator', 'creator']) {
      mockTelegram({ ok: true, result: { status } })
      assert.equal(await isMember('@testzhyr', 1), true, status)
    }
  })

  it('treats left and kicked users as not subscribed', async () => {
    const isMember = createBotMembershipChecker(BOT_TOKEN)
    for (const status of ['left', 'kicked']) {
      mockTelegram({ ok: true, result: { status } })
      assert.equal(await isMember('@testzhyr', 1), false, status)
    }
  })

  it('throws with Telegram’s description when the API call fails', async () => {
    mockTelegram({ ok: false, description: 'Bad Request: chat not found' })
    const isMember = createBotMembershipChecker(BOT_TOKEN)
    await assert.rejects(isMember('@missing', 1), (error: unknown) => {
      assert.ok(error instanceof TelegramApiError)
      assert.equal(error.message, 'Bad Request: chat not found')
      return true
    })
  })
})

describe('createBotAdminChecker', () => {
  afterEach(() => mock.restoreAll())

  // Routes by Telegram method name: getMe returns the bot's id, getChatMember returns the status
  function mockBotApi(status: string) {
    mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      const method = String(input).split('/').pop()
      if (method === 'getMe') return new Response(JSON.stringify({ ok: true, result: { id: 9001 } }))
      return new Response(JSON.stringify({ ok: true, result: { status } }))
    })
  }

  it('is true when the bot is an administrator or creator', async () => {
    const isBotAdmin = createBotAdminChecker(BOT_TOKEN)
    for (const status of ['administrator', 'creator']) {
      mockBotApi(status)
      assert.equal(await isBotAdmin('@testzhyr'), true, status)
    }
  })

  it('is false when the bot is only a member', async () => {
    mockBotApi('member')
    assert.equal(await createBotAdminChecker(BOT_TOKEN)('@testzhyr'), false)
  })

  it('looks up the bot’s own id before checking the channel', async () => {
    const calls: string[] = []
    mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
      const method = String(input).split('/').pop() ?? ''
      calls.push(method)
      if (method === 'getMe') return new Response(JSON.stringify({ ok: true, result: { id: 9001 } }))
      assert.deepEqual(JSON.parse(String(init?.body)), { chat_id: '@testzhyr', user_id: 9001 })
      return new Response(JSON.stringify({ ok: true, result: { status: 'administrator' } }))
    })

    const isBotAdmin = createBotAdminChecker(BOT_TOKEN)
    await isBotAdmin('@testzhyr')
    await isBotAdmin('@testzhyr')
    assert.deepEqual(calls, ['getMe', 'getChatMember', 'getChatMember'])
  })
})
