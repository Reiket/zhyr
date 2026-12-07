import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { signInitData } from '../test/init-data.js'
import { verifyInitData } from './telegram.js'

const BOT_TOKEN = '123:test-token'
const ANN = { id: 42, first_name: 'Ann', username: 'ann' }
const TWO_DAYS_SECONDS = 2 * 24 * 60 * 60

describe('verifyInitData', () => {
  it('accepts initData signed with the bot token', () => {
    assert.deepEqual(verifyInitData(signInitData(ANN, BOT_TOKEN), BOT_TOKEN).user, ANN)
  })

  it('returns the start parameter when the app was opened from a link', () => {
    const verified = verifyInitData(signInitData(ANN, BOT_TOKEN, undefined, 'ref_3_7'), BOT_TOKEN)
    assert.equal(verified.startParam, 'ref_3_7')
  })

  it('has no start parameter for a plain launch', () => {
    assert.equal(verifyInitData(signInitData(ANN, BOT_TOKEN), BOT_TOKEN).startParam, undefined)
  })


  it('rejects initData signed with another token', () => {
    assert.throws(() => verifyInitData(signInitData(ANN, 'other-token'), BOT_TOKEN), /Hash mismatch/)
  })

  it('rejects tampered user data', () => {
    const tampered = signInitData(ANN, BOT_TOKEN).replace('Ann', 'Mallory')
    assert.throws(() => verifyInitData(tampered, BOT_TOKEN), /Hash mismatch/)
  })

  it('rejects initData older than a day', () => {
    const issuedTwoDaysAgo = Math.floor(Date.now() / 1000) - TWO_DAYS_SECONDS
    assert.throws(() => verifyInitData(signInitData(ANN, BOT_TOKEN, issuedTwoDaysAgo), BOT_TOKEN), /expired/)
  })

  it('rejects initData without a hash', () => {
    assert.throws(() => verifyInitData('auth_date=1', BOT_TOKEN), /Missing hash/)
  })
})
