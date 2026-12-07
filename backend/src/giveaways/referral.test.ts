import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { parseReferrer, referralParam } from './referral.js'

describe('referral parameter', () => {
  it('builds a parameter that parses back to the referrer', () => {
    assert.equal(parseReferrer(referralParam(3, 7), 3, 8), 7)
  })

  it('ignores a link for another giveaway', () => {
    assert.equal(parseReferrer(referralParam(3, 7), 4, 8), undefined)
  })

  it('ignores a user’s own link', () => {
    assert.equal(parseReferrer(referralParam(3, 7), 3, 7), undefined)
  })

  it('ignores parameters that are not referrals', () => {
    assert.equal(parseReferrer('something-else', 3, 8), undefined)
    assert.equal(parseReferrer('ref_3_x', 3, 8), undefined)
  })
})
