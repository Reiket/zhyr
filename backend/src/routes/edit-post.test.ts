import assert from 'node:assert/strict'
import { after, before, describe, it } from 'node:test'
import type { FastifyInstance } from 'fastify'
import { buildApp } from '../app.js'
import type { Database } from '../db/index.js'
import { createTestDb } from '../test/db.js'
import { signInitData } from '../test/init-data.js'
import { TelegramApiError, type PostEditor, type PostPublisher } from '../telegram/bot-api.js'

const BOT_TOKEN = '123:test-token'
const MINI_APP_LINK = 'https://t.me/zhyrhubnia_bot/app'
const OWNER = { id: 1, first_name: 'Owner' }
const OTHER = { id: 2, first_name: 'Other' }

const draft = {
  channel: '@testzhyr',
  title: 'Edit test',
  endsAt: '2099-12-01T20:00:00.000Z',
  prizes: 1,
  referral: false,
  twitchEnabled: false,
  twitchChannel: '',
  socials: [],
  text: 'Original text',
  hasImage: false,
}

function as(user: { id: number; first_name: string }) {
  return { authorization: `tma ${signInitData(user, BOT_TOKEN)}` }
}

describe('editing the post text', () => {
  let app: FastifyInstance
  let db: Database
  const edits: Parameters<PostEditor>[0][] = []
  let failNextEdit = false

  const fakePublisher: PostPublisher = async () => 900
  const fakeEditor: PostEditor = async (post) => {
    if (failNextEdit) {
      failNextEdit = false
      throw new TelegramApiError('Bad Request: message to edit not found')
    }
    edits.push(post)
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
      editPost: fakeEditor,
    })
    await app.ready()
  })

  after(() => app.close())

  async function createGiveaway(): Promise<number> {
    const response = await app.inject({ method: 'POST', url: '/giveaways', headers: as(OWNER), payload: draft })
    return response.json().id
  }

  async function postTextOf(giveawayId: number): Promise<string> {
    const response = await app.inject({ method: 'GET', url: `/giveaways/${giveawayId}`, headers: as(OWNER) })
    return response.json().postText
  }

  function editText(giveawayId: number, postText: string, user = OWNER) {
    return app.inject({
      method: 'PATCH',
      url: `/giveaways/${giveawayId}`,
      headers: as(user),
      payload: { postText },
    })
  }

  it('edits the channel post and then saves the new text', async () => {
    const giveawayId = await createGiveaway()
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })

    const response = await editText(giveawayId, 'Updated text')
    assert.equal(response.statusCode, 200)
    assert.equal(response.json().postText, 'Updated text')

    const edit = edits.at(-1)
    assert.ok(edit)
    assert.equal(edit.messageId, 900)
    assert.equal(edit.text, 'Updated text')
    assert.equal(edit.buttonUrl, `${MINI_APP_LINK}?startapp=join_${giveawayId}`)
  })

  it('only saves the text for a giveaway that is not published', async () => {
    const giveawayId = await createGiveaway()
    const editsBefore = edits.length

    const response = await editText(giveawayId, 'Draft text')
    assert.equal(response.statusCode, 200)
    assert.equal(edits.length, editsBefore)
    assert.equal(await postTextOf(giveawayId), 'Draft text')
  })

  it('keeps the old text when the channel post cannot be edited', async () => {
    const giveawayId = await createGiveaway()
    await app.inject({ method: 'POST', url: `/giveaways/${giveawayId}/publish`, headers: as(OWNER) })

    failNextEdit = true
    const response = await editText(giveawayId, 'Will fail')
    assert.equal(response.statusCode, 502)
    assert.equal(response.json().code, 'post_edit_failed')
    assert.equal(await postTextOf(giveawayId), 'Original text')
  })

  it('does not let someone else edit the text', async () => {
    const giveawayId = await createGiveaway()
    const response = await editText(giveawayId, 'Hijack', OTHER)
    assert.equal(response.statusCode, 404)
    assert.equal(await postTextOf(giveawayId), 'Original text')
  })
})
