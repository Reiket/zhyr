import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createState, InvalidStateError, verifyState } from './state.js'

const SECRET = 'test-secret'
const NOW = 1_800_000_000_000
const LINK = { userId: 42, giveawayId: 7 }

describe('Twitch state', () => {
  it('round-trips the user and giveaway ids', () => {
    const state = createState(LINK, SECRET, NOW)
    assert.deepEqual(verifyState(state, SECRET, NOW + 1000), LINK)
  })

  it('rejects a state signed with another secret', () => {
    const state = createState(LINK, 'other-secret', NOW)
    assert.throws(() => verifyState(state, SECRET, NOW), InvalidStateError)
  })

  it('rejects a tampered payload', () => {
    const [, signature] = createState(LINK, SECRET, NOW).split('.')
    const forgedPayload = Buffer.from(JSON.stringify({ userId: 7, giveawayId: 7, expiresAt: NOW + 60_000 })).toString(
      'base64url',
    )
    assert.throws(() => verifyState(`${forgedPayload}.${signature}`, SECRET, NOW), InvalidStateError)
  })

  it('rejects an expired state', () => {
    const state = createState(LINK, SECRET, NOW)
    assert.throws(() => verifyState(state, SECRET, NOW + 11 * 60 * 1000), InvalidStateError)
  })

  it('rejects a malformed state', () => {
    assert.throws(() => verifyState('not-a-state', SECRET, NOW), InvalidStateError)
  })
})
