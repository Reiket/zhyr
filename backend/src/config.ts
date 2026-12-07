import { z } from 'zod'

const env = z
  .object({
    PORT: z.coerce.number().default(3000),
    CORS_ORIGIN: z.string().default('http://localhost:5173'),
    FRONTEND_URL: z.string().default('http://localhost:5173'),
    DATABASE_URL: z.string().min(1),
    TELEGRAM_BOT_TOKEN: z.string().min(1),
    TWITCH_CLIENT_ID: z.string().optional(),
    TWITCH_CLIENT_SECRET: z.string().optional(),
    TWITCH_REDIRECT_URI: z.string().default('http://localhost:3000/auth/twitch/callback'),
    TOKEN_ENCRYPTION_KEY: z.string().optional(),
    // Full Mini App link from BotFather, e.g. https://t.me/<bot>/<app>. Needed for referral links
    TELEGRAM_MINI_APP_LINK: z.string().optional(),
  })
  .parse(process.env)

// Only validated when set; Twitch linking stays off without it
const encryptionKey = env.TOKEN_ENCRYPTION_KEY ? Buffer.from(env.TOKEN_ENCRYPTION_KEY, 'base64') : undefined
if (encryptionKey && encryptionKey.length !== 32) {
  throw new Error('TOKEN_ENCRYPTION_KEY must decode to 32 bytes (generate with: openssl rand -base64 32)')
}

export const config = {
  port: env.PORT,
  corsOrigin: env.CORS_ORIGIN,
  frontendUrl: env.FRONTEND_URL,
  databaseUrl: env.DATABASE_URL,
  telegramBotToken: env.TELEGRAM_BOT_TOKEN,
  miniAppLink: env.TELEGRAM_MINI_APP_LINK || undefined,
  // Twitch linking is switched off unless its credentials and the encryption key are all set
  twitch:
    env.TWITCH_CLIENT_ID && env.TWITCH_CLIENT_SECRET && encryptionKey
      ? {
          clientId: env.TWITCH_CLIENT_ID,
          clientSecret: env.TWITCH_CLIENT_SECRET,
          redirectUri: env.TWITCH_REDIRECT_URI,
          encryptionKey,
        }
      : undefined,
}
