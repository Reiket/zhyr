import { randomInt } from 'node:crypto'

export type Entry = { userId: number; tickets: number }

// Weighted draw without replacement: each pick is proportional to the tickets still in the pool.
// `random(max)` returns an integer in [0, max). The default uses a cryptographically secure source
export function drawWinners(
  entries: Entry[],
  count: number,
  random: (max: number) => number = (max) => randomInt(max),
): Entry[] {
  const pool = entries.filter((entry) => entry.tickets > 0).map((entry) => ({ ...entry }))
  const winners: Entry[] = []

  while (winners.length < count && pool.length > 0) {
    const total = pool.reduce((sum, entry) => sum + entry.tickets, 0)
    let pick = random(total)
    let index = 0
    while (pick >= pool[index].tickets) {
      pick -= pool[index].tickets
      index += 1
    }
    winners.push(...pool.splice(index, 1))
  }

  return winners
}
