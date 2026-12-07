import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm'
import type { Database } from '../db/index.js'
import { giveaways, users, winners } from '../db/schema.js'
import type { ResultsPoster } from '../telegram/bot-api.js'
import { escapeHtml } from '../telegram/format.js'

const MEDALS = ['🥇', '🥈', '🥉']

export type ResultRow = { place: number; name: string; telegramId: number }

// Winners are linked to their profile, so they are tagged even without a public username
export function buildResultsText(title: string, rows: ResultRow[]): string {
  const header = `🎉 Результати розіграшу «${escapeHtml(title)}»`
  if (rows.length === 0) {
    return `${header}\n\nЦього разу переможців немає: ніхто не виконав умови розіграшу.`
  }

  const lines = rows.map((row) => {
    const medal = MEDALS[row.place - 1] ?? ''
    return `${medal} ${row.place} місце — <a href="tg://user?id=${row.telegramId}">${escapeHtml(row.name)}</a>`.trim()
  })
  return `${header}\n\n${lines.join('\n')}\n\nДякуємо всім за участь!`
}

// Announces the winners of one finished, published giveaway. Does nothing if it was already announced
export async function publishResults(
  db: Database,
  giveawayId: number,
  postResults: ResultsPoster,
  miniAppLink?: string,
): Promise<void> {
  const [giveaway] = await db
    .select({
      title: giveaways.title,
      channel: giveaways.channel,
      active: giveaways.active,
      telegramMessageId: giveaways.telegramMessageId,
      resultsPostedAt: giveaways.resultsPostedAt,
    })
    .from(giveaways)
    .where(eq(giveaways.id, giveawayId))
    .limit(1)
  if (!giveaway || giveaway.active || giveaway.telegramMessageId === null || giveaway.resultsPostedAt !== null) {
    return
  }

  const rows = await db
    .select({ place: winners.place, name: users.firstName, telegramId: users.telegramId })
    .from(winners)
    .innerJoin(users, eq(users.id, winners.userId))
    .where(eq(winners.giveawayId, giveawayId))
    .orderBy(asc(winners.place))

  await postResults({
    channel: giveaway.channel,
    replyToMessageId: giveaway.telegramMessageId,
    html: buildResultsText(giveaway.title, rows),
    buttonUrl: miniAppLink ? `${miniAppLink}?startapp=results_${giveawayId}` : undefined,
  })
  await db.update(giveaways).set({ resultsPostedAt: new Date() }).where(eq(giveaways.id, giveawayId))
}

// Retries every finished, published giveaway whose results are still missing, e.g. after a failed post
export async function publishPendingResults(
  db: Database,
  postResults: ResultsPoster,
  onError: (error: unknown) => void,
  miniAppLink?: string,
): Promise<void> {
  const pending = await db
    .select({ id: giveaways.id })
    .from(giveaways)
    .where(and(eq(giveaways.active, false), isNotNull(giveaways.telegramMessageId), isNull(giveaways.resultsPostedAt)))

  for (const giveaway of pending) {
    await publishResults(db, giveaway.id, postResults, miniAppLink).catch(onError)
  }
}
