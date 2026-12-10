import { and, eq, sql } from 'drizzle-orm'
import type { Database } from '../db/index.js'
import { giveaways, participants } from '../db/schema.js'

type Progress = { telegramDone: boolean; twitchDone: boolean; extraDone: boolean }
type Requirements = { twitchEnabled: boolean; socials: unknown[] }

// A participant counts only once every requirement of the giveaway is met
export function requirementsMet(progress: Progress, requirements: Requirements): boolean {
  return (
    progress.telegramDone &&
    (!requirements.twitchEnabled || progress.twitchDone) &&
    (requirements.socials.length === 0 || progress.extraDone)
  )
}

// Recomputes the qualified flag after a progress change, and moves the referral bonus with it
export async function syncParticipant(db: Database, giveawayId: number, userId: number): Promise<void> {
  const [giveaway] = await db
    .select({ twitchEnabled: giveaways.twitchEnabled, socials: giveaways.socials })
    .from(giveaways)
    .where(eq(giveaways.id, giveawayId))
    .limit(1)
  const [row] = await db
    .select()
    .from(participants)
    .where(and(eq(participants.giveawayId, giveawayId), eq(participants.userId, userId)))
    .limit(1)
  if (!giveaway || !row) return

  const qualified = requirementsMet(row, giveaway)
  if (qualified === row.qualified) return

  // Only the call that flips the flag moves the referral bonus, so two overlapping checks can't both count it
  const [flipped] = await db
    .update(participants)
    .set({ qualified })
    .where(and(eq(participants.id, row.id), eq(participants.qualified, !qualified)))
    .returning({ referredBy: participants.referredBy })
  if (!flipped || flipped.referredBy === null) return

  await db
    .update(participants)
    .set({ referralTickets: sql`greatest(${participants.referralTickets} + ${qualified ? 1 : -1}, 0)` })
    .where(and(eq(participants.giveawayId, giveawayId), eq(participants.userId, flipped.referredBy)))
}

// Clears the Twitch check on every giveaway the user is in, then recomputes each row. Used when the linked account changes
export async function resetTwitchDone(db: Database, userId: number): Promise<void> {
  const rows = await db
    .update(participants)
    .set({ twitchDone: false })
    .where(eq(participants.userId, userId))
    .returning({ giveawayId: participants.giveawayId })
  for (const row of rows) await syncParticipant(db, row.giveawayId, userId)
}
