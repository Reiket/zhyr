import { boolean, customType, integer, jsonb, pgTable, serial, text, timestamp, unique, bigint } from 'drizzle-orm/pg-core'

const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => 'bytea' })

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  telegramId: bigint('telegram_id', { mode: 'number' }).notNull().unique(),
  firstName: text('first_name').notNull(),
  username: text('username'),
  twitchId: text('twitch_id'),
  twitchLogin: text('twitch_login'),
  twitchRefreshToken: text('twitch_refresh_token'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const giveaways = pgTable('giveaways', {
  id: serial('id').primaryKey(),
  ownerId: integer('owner_id')
    .notNull()
    .references(() => users.id),
  title: text('title').notNull(),
  channel: text('channel').notNull(),
  prizes: integer('prizes').notNull(),
  endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
  postText: text('post_text').notNull().default(''),
  hasImage: boolean('has_image').notNull().default(false),
  referral: boolean('referral').notNull().default(false),
  twitchEnabled: boolean('twitch_enabled').notNull().default(false),
  twitchChannel: text('twitch_channel').notNull().default(''),
  socials: jsonb('socials').notNull().$type<{ id: number; platform: string; url: string }[]>().default([]),
  // Optional post image, stored in the database. The Telegram post is set once published
  image: bytea('image'),
  imageType: text('image_type'),
  telegramMessageId: integer('telegram_message_id'),
  publishedAt: timestamp('published_at', { withTimezone: true }),
  // Set once the winners are announced in the channel
  resultsPostedAt: timestamp('results_posted_at', { withTimezone: true }),
  active: boolean('active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
})

export const participants = pgTable(
  'participants',
  {
    id: serial('id').primaryKey(),
    giveawayId: integer('giveaway_id')
      .notNull()
      .references(() => giveaways.id),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    baseTickets: integer('base_tickets').notNull().default(0),
    referralTickets: integer('referral_tickets').notNull().default(0),
    twitchDone: boolean('twitch_done').notNull().default(false),
    telegramDone: boolean('telegram_done').notNull().default(false),
    extraDone: boolean('extra_done').notNull().default(false),
    // Every requirement is met. Only qualified rows are counted, listed, and can win
    qualified: boolean('qualified').notNull().default(false),
    referredBy: integer('referred_by').references(() => users.id),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique().on(table.giveawayId, table.userId)],
)

export const winners = pgTable(
  'winners',
  {
    id: serial('id').primaryKey(),
    giveawayId: integer('giveaway_id')
      .notNull()
      .references(() => giveaways.id),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id),
    place: integer('place').notNull(),
    tickets: integer('tickets').notNull(),
    drawnAt: timestamp('drawn_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [unique().on(table.giveawayId, table.place), unique().on(table.giveawayId, table.userId)],
)
