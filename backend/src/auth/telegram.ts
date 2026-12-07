import { createHmac, timingSafeEqual } from 'node:crypto'
import { z } from 'zod'

// Telegram's initData is only trusted for a day after it was issued
const MAX_AGE_SECONDS = 24 * 60 * 60

const telegramUserSchema = z.object({
  id: z.number().int(),
  first_name: z.string(),
  username: z.string().optional(),
})

export type TelegramUser = z.infer<typeof telegramUserSchema>
export type VerifiedInitData = { user: TelegramUser; startParam: string | undefined }

export class InvalidInitDataError extends Error {}

// Validation steps: https://docs.telegram-mini-apps.com/platform/init-data#validating
export function verifyInitData(initData: string, botToken: string, nowMs = Date.now()): VerifiedInitData {
  const params = new URLSearchParams(initData)
  const hash = params.get('hash')
  params.delete('hash')
  if (!hash) throw new InvalidInitDataError('Missing hash')

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')

  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest()
  const expected = createHmac('sha256', secretKey).update(dataCheckString).digest('hex')

  const isValid = hash.length === expected.length && timingSafeEqual(Buffer.from(hash), Buffer.from(expected))
  if (!isValid) throw new InvalidInitDataError('Hash mismatch')

  const authDate = Number(params.get('auth_date'))
  if (!Number.isFinite(authDate) || nowMs / 1000 - authDate > MAX_AGE_SECONDS) {
    throw new InvalidInitDataError('initData expired')
  }

  return {
    user: telegramUserSchema.parse(JSON.parse(params.get('user') ?? 'null')),
    // Set when the Mini App was opened from a link like t.me/<bot>/<app>?startapp=<param>
    startParam: params.get('start_param') ?? undefined,
  }
}
