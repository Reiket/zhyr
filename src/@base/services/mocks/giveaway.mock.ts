import { MOCK_DELAY_MS } from '@base/constants/ui'
import type {
  GiveawayDetails,
  JoinedGiveaway,
  MyGiveaway,
  OrganizerParticipant,
  ParticipationDto,
  Winner,
} from '@base/constants/giveaway.types'
import { REFERRAL_LINK } from '@base/constants/giveaway'
import { toLocalDateTimeInput } from '@base/core/utils/format'

const MINUTE = 6e4
const HOUR = 36e5
const DAY = 864e5

const isoIn = (ms: number): string => toLocalDateTimeInput(new Date(Date.now() + ms))

export function mockResponse<T>(data: T, delayMs: number = MOCK_DELAY_MS): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(data), delayMs))
}

export function mockMyGiveaways(): MyGiveaway[] {
  return [
    {
      id: 1,
      title: 'Розіграш 3 × Telegram Premium',
      channel: '@slatehub_',
      active: true,
      endsAt: isoIn(2 * DAY + 14 * HOUR + 35 * MINUTE),
      participants: 1248,
    },
    {
      id: 2,
      title: 'Механічна клавіатура Keychron',
      channel: '@slatehub_',
      active: true,
      endsAt: isoIn(6 * DAY + 3 * HOUR),
      participants: 532,
    },
    {
      id: 3,
      title: 'Steam-ключі: осінній дроп',
      channel: '@slate_games',
      active: false,
      endsAt: isoIn(-DAY),
      participants: 2087,
    },
  ]
}

export function mockJoinedGiveaways(): JoinedGiveaway[] {
  return [
    {
      id: 4,
      title: 'Розіграш 3 × Telegram Premium',
      channel: '@slatehub_',
      active: true,
      endsAt: isoIn(2 * DAY + 14 * HOUR + 35 * MINUTE),
      tickets: 4,
    },
    {
      id: 5,
      title: 'AirPods Pro від IT-спільноти',
      channel: '@kyiv_devs',
      active: true,
      endsAt: isoIn(DAY + 5 * HOUR),
      tickets: 1,
    },
    {
      id: 6,
      title: 'Підписка Spotify на 6 місяців',
      channel: '@music_ua',
      active: false,
      endsAt: isoIn(-DAY),
      tickets: 2,
    },
  ]
}

export function mockGiveawayDetails(patch: Partial<GiveawayDetails> = {}): GiveawayDetails {
  return {
    id: 1,
    title: 'Розіграш 3 × Telegram Premium',
    channel: '@slatehub_',
    active: true,
    prizes: 3,
    twitchChannel: 'slatehub_',
    endsAt: isoIn(2 * DAY + 14 * HOUR + 35 * MINUTE + 12e3),
    postText: 'Розігруємо 3 підписки Telegram Premium на рік серед підписників каналу!',
    socials: [{ id: 1, platform: 'YouTube', url: 'https://youtube.com/@slatehub' }],
    participantsCount: 1248,
    ticketsIssued: 3910,
    referralTickets: 2662,
    participantsToday: 86,
    ...patch,
  }
}

export function mockOrganizerParticipants(): OrganizerParticipant[] {
  return [
    { handle: '@alex_k', name: 'Олександр К.', base: 1, referrals: 5 },
    { handle: '@marta_lviv', name: 'Марта Гнатюк', base: 1, referrals: 3 },
    { handle: '@ostap_dev', name: 'Остап Дев', base: 1, referrals: 3 },
    { handle: '@ivan.petrenko', name: 'Іван Петренко', base: 1, referrals: 2 },
    { handle: '@sofiia_m', name: 'Софія Мельник', base: 1, referrals: 1 },
    { handle: '@dmytro_ua', name: 'Дмитро Коваль', base: 1, referrals: 0 },
    { handle: '@yulia.art', name: 'Юлія Бондар', base: 1, referrals: 0 },
    { handle: '@taras_b', name: 'Тарас Бойко', base: 1, referrals: 4 },
  ]
}

export function mockWinners(): Winner[] {
  return [
    { place: 1, handle: '@marta_lviv', name: 'Марта Гнатюк', tickets: 4 },
    { place: 2, handle: '@taras_b', name: 'Тарас Бойко', tickets: 5 },
    { place: 3, handle: '@yulia.art', name: 'Юлія Бондар', tickets: 1 },
  ]
}

export function mockParticipation(patch: Partial<ParticipationDto> = {}): ParticipationDto {
  return {
    telegramDone: true,
    twitchDone: false,
    extraDone: false,
    twitchLogin: null,
    baseTickets: 1,
    referralLink: REFERRAL_LINK,
    referralFriends: 3,
    referralBonus: 3,
    totalParticipants: 1248,
    ...patch,
  }
}

// Stands in for the signed-in user until the backend has a /me endpoint
export function mockCurrentUser(): { name: string; handle: string; memberNumber: number } {
  return { name: 'Остап Дев', handle: '@ostap_dev', memberNumber: 142 }
}

// Stands in for the channel's public info until the backend can read it from Telegram
export function mockChannelInfo(channel: string): { title: string; subscribers: number; photo: string | null } {
  return { title: channel.replace(/^@/, ''), subscribers: 12486, photo: null }
}

export function mockBotPermission(): { isAdmin: boolean } {
  return { isAdmin: true }
}

export function mockCheck(done = true): { done: boolean } {
  return { done }
}

export function mockTwitchLink(giveawayId: number): { url: string } {
  // Returns to this app the same way the backend callback does, so the flow can be tested without Twitch
  return { url: `${window.location.origin}/?giveaway=${giveawayId}&twitch=linked` }
}
