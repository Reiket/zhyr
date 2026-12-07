import { API_BASE_URL, API_ENDPOINTS } from '@base/constants/api'
import type {
  ChannelInfo,
  CheckStatus,
  CurrentUser,
  GiveawayDetails,
  GiveawayDraft,
  JoinedGiveaway,
  MyGiveaway,
  OrganizerParticipant,
  ParticipationDto,
  Winner,
} from '@base/constants/giveaway.types'
import { request } from './http'
import * as mock from './mocks/giveaway.mock'

// Without a configured API base URL the services serve in-repo fixtures,
// so the prototype runs without a backend.
const useMocks = API_BASE_URL === ''

const CHECK_DELAY_MS = 1000
const BOT_CHECK_DELAY_MS = 1100

export type BotPermissionDto = { isAdmin: boolean }
export type CheckDto = { done: boolean }
export type TwitchLinkDto = { url: string }

export function fetchMyGiveaways(): Promise<MyGiveaway[]> {
  return useMocks ? mock.mockResponse(mock.mockMyGiveaways()) : request<MyGiveaway[]>(API_ENDPOINTS.giveaways.mine)
}

export function fetchJoinedGiveaways(): Promise<JoinedGiveaway[]> {
  return useMocks
    ? mock.mockResponse(mock.mockJoinedGiveaways())
    : request<JoinedGiveaway[]>(API_ENDPOINTS.giveaways.joined)
}

export function fetchGiveawayDetails(id: number): Promise<GiveawayDetails> {
  return useMocks
    ? mock.mockResponse(mock.mockGiveawayDetails())
    : request<GiveawayDetails>(API_ENDPOINTS.giveaways.byId(id))
}

export function fetchParticipants(id: number): Promise<OrganizerParticipant[]> {
  return useMocks
    ? mock.mockResponse(mock.mockOrganizerParticipants())
    : request<OrganizerParticipant[]>(API_ENDPOINTS.giveaways.participants(id))
}

export function fetchWinners(id: number): Promise<Winner[]> {
  return useMocks ? mock.mockResponse(mock.mockWinners()) : request<Winner[]>(API_ENDPOINTS.giveaways.winners(id))
}

export function fetchParticipation(id: number): Promise<ParticipationDto> {
  return useMocks
    ? mock.mockResponse(mock.mockParticipation())
    : request<ParticipationDto>(API_ENDPOINTS.giveaways.participation(id))
}

export function fetchChannelInfo(channel: string): Promise<ChannelInfo> {
  return useMocks
    ? mock.mockResponse(mock.mockChannelInfo(channel), CHECK_DELAY_MS)
    : request<{ title: string; subscribers: number; photoUrl: string | null }>(
        `${API_ENDPOINTS.channels.info}?channel=${encodeURIComponent(channel)}`,
      ).then((info) => ({
        title: info.title,
        subscribers: info.subscribers,
        photo: info.photoUrl ? `${API_BASE_URL}${info.photoUrl}` : null,
      }))
}

export function fetchCurrentUser(): Promise<CurrentUser> {
  return useMocks
    ? mock.mockResponse(mock.mockCurrentUser(), CHECK_DELAY_MS)
    : request<CurrentUser>(API_ENDPOINTS.me)
}

export function unlinkTwitchAccount(): Promise<void> {
  return useMocks
    ? mock.mockResponse(undefined, CHECK_DELAY_MS)
    : request<void>(API_ENDPOINTS.account.unlinkTwitch, { method: 'POST' })
}

export function checkBotPermissions(channel: string): Promise<BotPermissionDto> {
  return useMocks
    ? mock.mockResponse(mock.mockBotPermission(), BOT_CHECK_DELAY_MS)
    : request<BotPermissionDto>(API_ENDPOINTS.bot.permissions, { method: 'POST', body: { channel } })
}

// Date inputs have no time zone, so convert in the browser's zone before sending
const toIsoDateTime = (localValue: string): string => new Date(localValue).toISOString()

export function createGiveaway(draft: GiveawayDraft): Promise<{ id: number }> {
  return useMocks
    ? mock.mockResponse({ id: 1 }, BOT_CHECK_DELAY_MS)
    : request<{ id: number }>(API_ENDPOINTS.giveaways.create, {
        method: 'POST',
        body: {
          ...draft,
          endsAt: toIsoDateTime(draft.endsAt),
          socials: draft.extraLinksEnabled ? draft.socials : [],
        },
      })
}

export function uploadGiveawayImage(id: number, image: File): Promise<void> {
  return useMocks
    ? mock.mockResponse(undefined, BOT_CHECK_DELAY_MS)
    : request<void>(API_ENDPOINTS.giveaways.image(id), { method: 'POST', body: image })
}

// Posts the giveaway to the channel. Returns the details, so the app can open the organizer page
export function publishGiveaway(id: number): Promise<GiveawayDetails> {
  return useMocks
    ? mock.mockResponse(mock.mockGiveawayDetails({ id }), BOT_CHECK_DELAY_MS)
    : request<GiveawayDetails>(API_ENDPOINTS.giveaways.publish(id), { method: 'POST' })
}

export function updateGiveawayPostText(id: number, text: string): Promise<GiveawayDetails> {
  return useMocks
    ? mock.mockResponse(mock.mockGiveawayDetails({ postText: text }))
    : request<GiveawayDetails>(API_ENDPOINTS.giveaways.byId(id), { method: 'PATCH', body: { postText: text } })
}

export function updateGiveawayEndsAt(id: number, endsAt: string): Promise<GiveawayDetails> {
  return useMocks
    ? mock.mockResponse(mock.mockGiveawayDetails({ endsAt }))
    : request<GiveawayDetails>(API_ENDPOINTS.giveaways.byId(id), {
        method: 'PATCH',
        body: { endsAt: toIsoDateTime(endsAt) },
      })
}

export function finishGiveaway(id: number): Promise<GiveawayDetails> {
  return useMocks
    ? mock.mockResponse(mock.mockGiveawayDetails({ active: false }))
    : request<GiveawayDetails>(API_ENDPOINTS.giveaways.finish(id), { method: 'POST' })
}

export function checkTelegramSubscription(id: number): Promise<CheckDto> {
  return useMocks
    ? mock.mockResponse(mock.mockCheck(), CHECK_DELAY_MS)
    : request<CheckDto>(API_ENDPOINTS.giveaways.check(id, 'telegram'), { method: 'POST' })
}

export function linkTwitchAccount(id: number): Promise<TwitchLinkDto> {
  return useMocks
    ? mock.mockResponse(mock.mockTwitchLink(id))
    : request<TwitchLinkDto>(API_ENDPOINTS.giveaways.twitchLink(id), { method: 'POST' })
}

export function checkTwitchSubscription(id: number): Promise<CheckDto> {
  return useMocks
    ? mock.mockResponse(mock.mockCheck(), CHECK_DELAY_MS)
    : request<CheckDto>(API_ENDPOINTS.giveaways.check(id, 'twitch'), { method: 'POST' })
}

// Records that the user opened the extra link. The server only accepts this after the Telegram step
export function markExtraLinkVisited(id: number): Promise<CheckDto> {
  return useMocks
    ? mock.mockResponse({ done: true }, CHECK_DELAY_MS)
    : request<CheckDto>(API_ENDPOINTS.giveaways.extraLink(id), { method: 'POST' })
}

export function toCheckStatus(done: boolean): CheckStatus {
  return done ? 'done' : 'pending'
}
