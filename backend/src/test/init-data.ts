import { createHmac } from 'node:crypto'

type TestUser = { id: number; first_name: string; username?: string }

// Builds initData the way Telegram does, so tests run through the real validation path
export function signInitData(
  user: TestUser,
  botToken: string,
  authDate = Math.floor(Date.now() / 1000),
  startParam?: string,
): string {
  const entries: Record<string, string> = { auth_date: String(authDate), user: JSON.stringify(user) }
  if (startParam !== undefined) entries.start_param = startParam
  const params = new URLSearchParams(entries)

  const dataCheckString = [...params.entries()]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n')

  const secretKey = createHmac('sha256', 'WebAppData').update(botToken).digest()
  params.set('hash', createHmac('sha256', secretKey).update(dataCheckString).digest('hex'))

  return params.toString()
}
