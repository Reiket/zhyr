import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { decryptToken, encryptToken } from './token-crypto.js'

const KEY = Buffer.alloc(32, 7)

describe('token encryption', () => {
  it('decrypts what it encrypted', () => {
    const stored = encryptToken('refresh-token-value', KEY)
    assert.equal(decryptToken(stored, KEY), 'refresh-token-value')
  })

  it('does not store the plain token', () => {
    assert.ok(!encryptToken('refresh-token-value', KEY).includes('refresh-token-value'))
  })

  it('uses a fresh IV each time', () => {
    assert.notEqual(encryptToken('same', KEY), encryptToken('same', KEY))
  })

  it('rejects decryption with another key', () => {
    const stored = encryptToken('refresh-token-value', KEY)
    assert.throws(() => decryptToken(stored, Buffer.alloc(32, 9)))
  })

  it('rejects tampered ciphertext', () => {
    const [iv, tag, ciphertext] = encryptToken('refresh-token-value', KEY).split('.')
    const flipped = Buffer.from(ciphertext, 'base64url')
    flipped[0] = (flipped[0] ?? 0) ^ 0xff
    assert.throws(() => decryptToken([iv, tag, flipped.toString('base64url')].join('.'), KEY))
  })
})
