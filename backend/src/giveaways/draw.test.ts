import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { drawWinners } from './draw.js'

const ENTRIES = [
  { userId: 1, tickets: 1 },
  { userId: 2, tickets: 3 },
]

// Returns the given values in order, to control the draw
function sequence(...values: number[]) {
  let index = 0
  return (max: number) => {
    const value = values[index]
    index += 1
    assert.ok(value < max, `value ${value} must be below ${max}`)
    return value
  }
}

describe('drawWinners', () => {
  it('picks by ticket weight: the first ticket range belongs to user 1', () => {
    assert.deepEqual(
      drawWinners(ENTRIES, 1, sequence(0)).map((entry) => entry.userId),
      [1],
    )
  })

  it('picks user 2 when the value falls in its ticket range', () => {
    assert.deepEqual(
      drawWinners(ENTRIES, 1, sequence(1)).map((entry) => entry.userId),
      [2],
    )
  })

  it('does not pick the same user twice', () => {
    const winners = drawWinners(ENTRIES, 2, sequence(0, 0))
    assert.deepEqual(
      winners.map((entry) => entry.userId),
      [1, 2],
    )
  })

  it('returns fewer winners than requested when there are not enough entries', () => {
    assert.equal(drawWinners(ENTRIES, 5).length, 2)
  })

  it('never picks users without tickets', () => {
    const winners = drawWinners([{ userId: 9, tickets: 0 }, ...ENTRIES], 3)
    assert.ok(winners.every((entry) => entry.userId !== 9))
  })

  it('returns no winners for an empty pool', () => {
    assert.deepEqual(drawWinners([], 3), [])
  })
})
