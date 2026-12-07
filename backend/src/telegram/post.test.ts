import assert from 'node:assert/strict'
import { afterEach, describe, it, mock } from 'node:test'
import { createBotPostEditor, createBotPostPublisher, createBotResultsPoster, TelegramApiError } from './bot-api.js'

const BOT_TOKEN = '123:test-token'
const BUTTON_URL = 'https://t.me/zhyrhubnia_bot/app?startapp=join_3'

function mockSend(result: unknown) {
  const calls: { url: string; body: FormData }[] = []
  mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(input), body: init?.body as FormData })
    return new Response(JSON.stringify(result), { status: 200 })
  })
  return calls
}

describe('createBotPostPublisher', () => {
  afterEach(() => mock.restoreAll())

  it('sends a text message with a join button when there is no image', async () => {
    const calls = mockSend({ ok: true, result: { message_id: 42 } })
    const messageId = await createBotPostPublisher(BOT_TOKEN)({
      channel: '@testzhyr',
      text: 'Post text',
      buttonUrl: BUTTON_URL,
      image: null,
    })

    assert.equal(messageId, 42)
    assert.ok(calls[0].url.endsWith('/sendMessage'))
    assert.equal(calls[0].body.get('text'), 'Post text')
    assert.equal(calls[0].body.get('photo'), null)
    assert.ok(String(calls[0].body.get('reply_markup')).includes(BUTTON_URL))
  })

  it('sends a photo with the text as caption when there is an image', async () => {
    const calls = mockSend({ ok: true, result: { message_id: 43 } })
    const messageId = await createBotPostPublisher(BOT_TOKEN)({
      channel: '@testzhyr',
      text: 'Post text',
      buttonUrl: BUTTON_URL,
      image: { data: Buffer.from([1, 2, 3]), type: 'image/png' },
    })

    assert.equal(messageId, 43)
    assert.ok(calls[0].url.endsWith('/sendPhoto'))
    assert.equal(calls[0].body.get('caption'), 'Post text')
    assert.ok(calls[0].body.get('photo') instanceof Blob)
  })

  it('throws with Telegram’s description when the post is rejected', async () => {
    mockSend({ ok: false, description: 'Forbidden: bot is not a member of the channel chat' })
    await assert.rejects(
      createBotPostPublisher(BOT_TOKEN)({ channel: '@testzhyr', text: 'x', buttonUrl: BUTTON_URL, image: null }),
      (error: unknown) => error instanceof TelegramApiError && error.message.includes('not a member'),
    )
  })
})

describe('createBotPostEditor', () => {
  afterEach(() => mock.restoreAll())

  it('edits the text of a text post', async () => {
    const calls: { url: string; body: Record<string, unknown> }[] = []
    mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), body: JSON.parse(String(init?.body)) })
      return new Response(JSON.stringify({ ok: true, result: true }))
    })

    await createBotPostEditor(BOT_TOKEN)({
      channel: '@testzhyr',
      messageId: 7,
      text: 'New text',
      buttonUrl: BUTTON_URL,
      hasImage: false,
    })
    assert.ok(calls[0].url.endsWith('/editMessageText'))
    assert.equal(calls[0].body.text, 'New text')
    assert.equal(calls[0].body.message_id, 7)
  })

  it('edits the caption of a photo post', async () => {
    const calls: { url: string; body: Record<string, unknown> }[] = []
    mock.method(globalThis, 'fetch', async (input: string | URL | Request, init?: RequestInit) => {
      calls.push({ url: String(input), body: JSON.parse(String(init?.body)) })
      return new Response(JSON.stringify({ ok: true, result: true }))
    })

    await createBotPostEditor(BOT_TOKEN)({
      channel: '@testzhyr',
      messageId: 7,
      text: 'New text',
      buttonUrl: BUTTON_URL,
      hasImage: true,
    })
    assert.ok(calls[0].url.endsWith('/editMessageCaption'))
    assert.equal(calls[0].body.caption, 'New text')
  })

  it('treats an unchanged text as success', async () => {
    mock.method(globalThis, 'fetch', async () =>
      new Response(JSON.stringify({ ok: false, description: 'Bad Request: message is not modified' })),
    )
    await createBotPostEditor(BOT_TOKEN)({
      channel: '@testzhyr',
      messageId: 7,
      text: 'Same',
      buttonUrl: BUTTON_URL,
      hasImage: false,
    })
  })

  it('throws with Telegram’s description for other failures', async () => {
    mock.method(globalThis, 'fetch', async () =>
      new Response(JSON.stringify({ ok: false, description: 'Bad Request: message to edit not found' })),
    )
    await assert.rejects(
      createBotPostEditor(BOT_TOKEN)({ channel: '@testzhyr', messageId: 7, text: 'x', buttonUrl: BUTTON_URL, hasImage: false }),
      TelegramApiError,
    )
  })
})

describe('createBotResultsPoster', () => {
  afterEach(() => mock.restoreAll())

  it('posts the results as a reply and changes the original post’s button to Результати', async () => {
    const calls: string[] = []
    mock.method(globalThis, 'fetch', async (input: string | URL | Request) => {
      calls.push(String(input).split('/').pop() ?? '')
      return new Response(JSON.stringify({ ok: true, result: true }))
    })

    await createBotResultsPoster(BOT_TOKEN)({
      channel: '@testzhyr',
      replyToMessageId: 42,
      html: 'Results',
      buttonUrl: BUTTON_URL,
    })
    assert.deepEqual(calls, ['sendMessage', 'editMessageReplyMarkup'])
  })
})
