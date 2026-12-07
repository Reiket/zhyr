import { z } from 'zod'

export type TwitchConfig = {
  clientId: string
  clientSecret: string
  redirectUri: string
  // 32-byte key that encrypts stored refresh tokens
  encryptionKey: Buffer
}

export type TokenPair = { accessToken: string; refreshToken: string }

// Lets us read the user's follows for the channel follow check
const SCOPES = 'user:read:follows'
const RETRY_DELAY_MS = 500

const tokenResponseSchema = z.object({ access_token: z.string(), refresh_token: z.string() })
const usersResponseSchema = z.object({ data: z.array(z.object({ id: z.string(), login: z.string() })) })
const followedResponseSchema = z.object({ data: z.array(z.object({ broadcaster_login: z.string() })) })

export class TwitchApiError extends Error {}

// Twitch rejected the token itself, so the user has to link again
export class TwitchAuthError extends TwitchApiError {}

export function buildAuthorizeUrl(config: TwitchConfig, state: string): string {
  const url = new URL('https://id.twitch.tv/oauth2/authorize')
  url.searchParams.set('client_id', config.clientId)
  url.searchParams.set('redirect_uri', config.redirectUri)
  url.searchParams.set('response_type', 'code')
  url.searchParams.set('scope', SCOPES)
  url.searchParams.set('state', state)
  return url.toString()
}

// Twitch sometimes answers 429 or 5xx, or drops the connection. One retry smooths over those without making users press again
async function fetchWithRetry(url: string, init: RequestInit): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, init)
      const isTransient = response.status === 429 || response.status >= 500
      if (!isTransient || attempt >= 2) return response
    } catch (error) {
      if (attempt >= 2) throw error
    }
    await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS))
  }
}

async function requestToken(params: Record<string, string>): Promise<TokenPair> {
  const response = await fetchWithRetry('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(params),
  })
  if (response.status === 400 || response.status === 401) {
    throw new TwitchAuthError(`Twitch rejected the token request (${response.status})`)
  }
  if (!response.ok) {
    throw new TwitchApiError(`Twitch token request failed (${response.status})`)
  }

  const body = tokenResponseSchema.parse(await response.json())
  return { accessToken: body.access_token, refreshToken: body.refresh_token }
}

export function exchangeCode(config: TwitchConfig, code: string): Promise<TokenPair> {
  return requestToken({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    code,
    grant_type: 'authorization_code',
    redirect_uri: config.redirectUri,
  })
}

// Twitch rotates refresh tokens: store the returned refreshToken, the old one stops working
export function refreshAccessToken(config: TwitchConfig, refreshToken: string): Promise<TokenPair> {
  return requestToken({
    client_id: config.clientId,
    client_secret: config.clientSecret,
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  })
}

async function helixGet<T extends z.ZodType>(
  config: TwitchConfig,
  accessToken: string,
  path: string,
  schema: T,
): Promise<z.output<T>> {
  const response = await fetchWithRetry(`https://api.twitch.tv/helix${path}`, {
    headers: { authorization: `Bearer ${accessToken}`, 'client-id': config.clientId },
  })
  if (!response.ok) {
    throw new TwitchApiError(`Twitch API ${path} failed (${response.status})`)
  }
  return schema.parse(await response.json())
}

export async function fetchCurrentUser(config: TwitchConfig, accessToken: string): Promise<{ id: string; login: string }> {
  const { data } = await helixGet(config, accessToken, '/users', usersResponseSchema)
  const [user] = data
  if (!user) throw new TwitchApiError('Twitch returned no user')
  return user
}

// True when the user follows the channel. Looks up the channel's user ID by its login first
export async function isFollowingChannel(
  config: TwitchConfig,
  accessToken: string,
  userId: string,
  channelLogin: string,
): Promise<boolean> {
  const { data: channels } = await helixGet(
    config,
    accessToken,
    `/users?login=${encodeURIComponent(channelLogin)}`,
    usersResponseSchema,
  )
  const [channel] = channels
  if (!channel) throw new TwitchApiError(`Twitch channel not found: ${channelLogin}`)

  const { data: followed } = await helixGet(
    config,
    accessToken,
    `/channels/followed?user_id=${encodeURIComponent(userId)}&broadcaster_id=${encodeURIComponent(channel.id)}`,
    followedResponseSchema,
  )
  return followed.length > 0
}
