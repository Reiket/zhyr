import type { GiveawayDraft, ScreenId, SocialPlatform } from './giveaway.types'

export const SCREENS: readonly { id: ScreenId; label: string }[] = [
  { id: 'home', label: 'Головна' },
  { id: 'create', label: 'Створення' },
  { id: 'preview', label: "Прев'ю поста" },
  { id: 'list', label: 'Мої / Активні' },
  { id: 'organizer', label: 'Кабінет організатора' },
  { id: 'participant', label: 'Сторінка учасника' },
  { id: 'results', label: 'Результати' },
]

export const SOCIAL_PLATFORMS = ['Instagram', 'YouTube', 'TikTok', 'X', 'Інше'] as const satisfies readonly SocialPlatform[]

export const PRIZES_MIN = 1
export const PRIZES_MAX = 50
export const POST_TEXT_MAX_LENGTH = 1024

export const MEDAL_BY_PLACE = { 1: '🥇', 2: '🥈', 3: '🥉' } as const

// Places beyond 3 have no medal
export function medalFor(place: number): string {
  return MEDAL_BY_PLACE[place as keyof typeof MEDAL_BY_PLACE] ?? ''
}

// Shown after the backend sends the user back from Twitch (?twitch=<result>)
export const TWITCH_LINK_MESSAGES: Record<string, string> = {
  linked: 'Twitch прив’язано',
  denied: 'Доступ до Twitch не надано',
  error: 'Не вдалося прив’язати Twitch',
}

// Shown when a subscription check fails. Keys are the backend's error codes
export const CHECK_FAILED_MESSAGE = 'Не вдалося перевірити підписку'
export const CHECK_ERROR_MESSAGES: Record<string, string> = {
  telegram_unavailable: 'Не вдалося перевірити підписку в Telegram. Спробуйте ще раз',
  telegram_required: 'Спочатку пройдіть перевірку Telegram',
  twitch_not_linked: 'Спочатку прив’яжіть Twitch',
  twitch_relink: 'Прив’язка Twitch застаріла. Прив’яжіть акаунт знову',
  twitch_unavailable: 'Twitch тимчасово недоступний. Спробуйте ще раз',
  giveaway_finished: 'Розіграш уже завершено',
  not_published: 'Розіграш ще не опубліковано',
}

export const REFERRAL_LINK = 'https://t.me/bot/app?startapp=ref_94821'

export const INITIAL_DRAFT: GiveawayDraft = {
  channel: '',
  title: '',
  endsAt: '',
  prizes: 0,
  referral: true,
  twitchEnabled: true,
  twitchChannel: '',
  extraLinksEnabled: false,
  socials: [],
  text: '',
  hasImage: false,
}
