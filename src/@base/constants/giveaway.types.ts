export type ScreenId = 'home' | 'create' | 'preview' | 'list' | 'organizer' | 'participant' | 'results'

export type AsyncStatus = 'idle' | 'loading' | 'succeeded' | 'failed'

export type SocialPlatform = 'Instagram' | 'YouTube' | 'TikTok' | 'X' | 'Інше'

export type SocialLink = { id: number; platform: SocialPlatform; url: string }

export type GiveawayDraft = {
  channel: string
  title: string
  endsAt: string
  prizes: number
  referral: boolean
  twitchEnabled: boolean
  twitchChannel: string
  extraLinksEnabled: boolean
  socials: SocialLink[]
  text: string
  hasImage: boolean
}

export type CurrentUser = {
  name: string
  handle: string
  memberNumber: number
}

export type ChannelInfo = {
  title: string
  subscribers: number
  photo: string | null
}

export type MyGiveaway = {
  id: number
  title: string
  channel: string
  active: boolean
  endsAt: string
  participants: number
}

export type JoinedGiveaway = {
  id: number
  title: string
  channel: string
  active: boolean
  endsAt: string
  tickets: number
}

export type GiveawayDetails = {
  id: number
  title: string
  channel: string
  active: boolean
  prizes: number
  twitchChannel: string
  endsAt: string
  postText: string
  socials: SocialLink[]
  participantsCount: number
  ticketsIssued: number
  referralTickets: number
  participantsToday: number
}

export type OrganizerParticipant = {
  handle: string
  name: string
  base: number
  referrals: number
}

export type Winner = {
  place: number
  handle: string
  name: string
  tickets: number
}

export type CheckStatus = 'pending' | 'checking' | 'done'

export type ParticipationDto = {
  telegramDone: boolean
  twitchDone: boolean
  extraDone: boolean
  twitchLogin: string | null
  baseTickets: number
  referralLink: string
  referralFriends: number
  referralBonus: number
  totalParticipants: number
}
