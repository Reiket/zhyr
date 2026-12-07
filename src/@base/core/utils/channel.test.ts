// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { normalizeChannel } from './channel'

describe('normalizeChannel', () => {
  it('adds the @ in front of a plain name', () => {
    expect(normalizeChannel('testzhyr')).toBe('@testzhyr')
  })

  it('keeps exactly one @ when the user types it', () => {
    expect(normalizeChannel('@@testzhyr')).toBe('@testzhyr')
  })

  it('drops spaces', () => {
    expect(normalizeChannel(' test zhyr ')).toBe('@testzhyr')
  })

  it('returns an empty value for an empty input', () => {
    expect(normalizeChannel('@')).toBe('')
    expect(normalizeChannel('')).toBe('')
  })
})
