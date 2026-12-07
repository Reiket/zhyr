import type { FastifyReply, FastifyRequest } from 'fastify'
import type { Database } from '../db/index.js'
import { users } from '../db/schema.js'
import { verifyInitData } from './telegram.js'

declare module 'fastify' {
  interface FastifyRequest {
    userId: number
    telegramId: number
    // Referral parameter from the link the Mini App was opened with, empty for a plain launch
    startParam: string
  }
}

// Expects `Authorization: tma <initData>`, the header format for Telegram Mini Apps
export function createAuthenticate(db: Database, botToken: string) {
  return async function authenticate(request: FastifyRequest, reply: FastifyReply) {
    const header = request.headers.authorization ?? ''
    if (!header.startsWith('tma ')) {
      return reply.code(401).send({ message: 'Unauthorized' })
    }

    let verified
    try {
      verified = verifyInitData(header.slice('tma '.length), botToken)
    } catch {
      return reply.code(401).send({ message: 'Unauthorized' })
    }
    const telegramUser = verified.user

    const [user] = await db
      .insert(users)
      .values({
        telegramId: telegramUser.id,
        firstName: telegramUser.first_name,
        username: telegramUser.username ?? null,
      })
      .onConflictDoUpdate({
        target: users.telegramId,
        set: { firstName: telegramUser.first_name, username: telegramUser.username ?? null },
      })
      .returning({ id: users.id })

    request.userId = user.id
    request.telegramId = telegramUser.id
    request.startParam = verified.startParam ?? ''
  }
}
