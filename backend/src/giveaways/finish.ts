import { and, eq, lte, sql } from 'drizzle-orm'
import type { Database } from '../db/index.js'
import { giveaways, participants, winners } from '../db/schema.js'
import { drawWinners } from './draw.js'

// Ends a giveaway and draws its winners. The update only matches an active giveaway,
// so a second call does nothing and the draw happens once
export async function finishGiveaway(db: Database, giveawayId: number, random?: (max: number) => number): Promise<void> {
  await db.transaction(async (tx) => {
    const [ended] = await tx
      .update(giveaways)
      .set({ active: false })
      .where(and(eq(giveaways.id, giveawayId), eq(giveaways.active, true)))
      .returning({ prizes: giveaways.prizes, twitchEnabled: giveaways.twitchEnabled, socials: giveaways.socials })
    if (!ended) return

    // Requirements: the Twitch check when Twitch is on, and the extra-link step when there are extra links
    const entries = await tx
      .select({
        userId: participants.userId,
        tickets: sql<number>`${participants.baseTickets} + ${participants.referralTickets}`.mapWith(Number),
      })
      .from(participants)
      .where(
        and(
          eq(participants.giveawayId, giveawayId),
          ended.twitchEnabled ? eq(participants.twitchDone, true) : undefined,
          ended.socials.length > 0 ? eq(participants.extraDone, true) : undefined,
        ),
      )

    const picked = drawWinners(entries, ended.prizes, random)
    if (picked.length === 0) return

    await tx.insert(winners).values(
      picked.map((entry, index) => ({
        giveawayId,
        userId: entry.userId,
        place: index + 1,
        tickets: entry.tickets,
      })),
    )
  })
}

// Finishes every active giveaway whose deadline has passed. Returns how many were finished
export async function finishDueGiveaways(db: Database, now = new Date()): Promise<number> {
  const due = await db
    .select({ id: giveaways.id })
    .from(giveaways)
    .where(and(eq(giveaways.active, true), lte(giveaways.endsAt, now)))

  for (const giveaway of due) {
    await finishGiveaway(db, giveaway.id)
  }
  return due.length
}
