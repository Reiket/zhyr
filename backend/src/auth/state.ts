import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

// The state links the Twitch redirect back to the user and giveaway that started it. Short-lived to limit replay
const STATE_TTL_MS = 10 * 60 * 1000

const statePayloadSchema = z.object({
  userId: z.number().int(),
  giveawayId: z.number().int(),
  expiresAt: z.number(),
})

export type LinkState = { userId: number; giveawayId: number }

export class InvalidStateError extends Error {}

function sign(payload: string, secret: string): string {
  return createHmac('sha256', secret).update(payload).digest('base64url')
}

export function createState({ userId, giveawayId }: LinkState, secret: string, nowMs = Date.now()): string {
  const payload = Buffer.from(JSON.stringify({ userId, giveawayId, expiresAt: nowMs + STATE_TTL_MS })).toString(
    'base64url',
  )
  return `${payload}.${sign(payload, secret)}`
}

export function verifyState(state: string, secret: string, nowMs = Date.now()): LinkState {
  const [payload, signature] = state.split('.')
  if (!payload || !signature) throw new InvalidStateError('Malformed state')

  const expected = sign(payload, secret)
  const isValid = signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected))
  if (!isValid) throw new InvalidStateError('Bad state signature')

  const data = statePayloadSchema.parse(JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')))
  if (data.expiresAt < nowMs) throw new InvalidStateError('State expired')

  return { userId: data.userId, giveawayId: data.giveawayId }
}
