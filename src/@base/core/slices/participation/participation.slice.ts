import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { AsyncStatus, CheckStatus, ParticipationDto } from '@base/constants/giveaway.types'
import { errorCode } from '@base/services/http'
import type { CheckDto } from '@base/services/giveaway.service'
import {
  checkTelegramSubscription,
  checkTwitchSubscription,
  fetchParticipation,
  linkTwitchAccount,
  markExtraLinkVisited,
  toCheckStatus,
  unlinkTwitchAccount,
} from '@base/services/giveaway.service'

export type ParticipationState = {
  status: AsyncStatus
  telegram: CheckStatus
  twitch: CheckStatus
  extra: CheckStatus
  twitchLogin: string | null
  baseTickets: number
  referralLink: string
  referralFriends: number
  referralBonus: number
  totalParticipants: number
}

const initialState: ParticipationState = {
  status: 'idle',
  telegram: 'pending',
  twitch: 'pending',
  extra: 'pending',
  twitchLogin: null,
  baseTickets: 0,
  referralLink: '',
  referralFriends: 0,
  referralBonus: 0,
  totalParticipants: 0,
}

export const loadParticipation = createAsyncThunk('participation/load', (id: number) => fetchParticipation(id))
// Rejections carry the backend's error code, so the screen can show a matching message
export const checkTelegram = createAsyncThunk<CheckDto, number, { rejectValue: string }>(
  'participation/checkTelegram',
  async (id, { rejectWithValue }) => {
    try {
      return await checkTelegramSubscription(id)
    } catch (error) {
      return rejectWithValue(errorCode(error))
    }
  },
)
// Saved on the server, so the step survives a reload and counts for the draw
export const visitExtraLink = createAsyncThunk<CheckDto, number, { rejectValue: string }>(
  'participation/visitExtraLink',
  async (id, { rejectWithValue }) => {
    try {
      return await markExtraLinkVisited(id)
    } catch (error) {
      return rejectWithValue(errorCode(error))
    }
  },
)

// Same-tab redirect: the backend sends the user back with ?giveaway=&twitch=, and the app reloads from there
export const linkTwitch = createAsyncThunk('participation/linkTwitch', async (id: number) => {
  const { url } = await linkTwitchAccount(id)
  window.location.assign(url)
})
export const unlinkTwitch = createAsyncThunk('participation/unlinkTwitch', () => unlinkTwitchAccount())

export const checkTwitch = createAsyncThunk<CheckDto, number, { rejectValue: string }>(
  'participation/checkTwitch',
  async (id, { rejectWithValue }) => {
    try {
      return await checkTwitchSubscription(id)
    } catch (error) {
      return rejectWithValue(errorCode(error))
    }
  },
)

function applyDto(state: ParticipationState, dto: ParticipationDto): void {
  state.telegram = toCheckStatus(dto.telegramDone)
  state.twitch = toCheckStatus(dto.twitchDone)
  state.extra = toCheckStatus(dto.extraDone)
  state.twitchLogin = dto.twitchLogin
  state.baseTickets = dto.baseTickets
  state.referralLink = dto.referralLink
  state.referralFriends = dto.referralFriends
  state.referralBonus = dto.referralBonus
  state.totalParticipants = dto.totalParticipants
}

const participationSlice = createSlice({
  name: 'participation',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadParticipation.pending, (state) => {
        state.status = 'loading'
      })
      .addCase(loadParticipation.fulfilled, (state, action) => {
        applyDto(state, action.payload)
        state.status = 'succeeded'
      })
      .addCase(loadParticipation.rejected, (state) => {
        state.status = 'failed'
      })
      .addCase(checkTelegram.pending, (state) => {
        state.telegram = 'checking'
      })
      .addCase(checkTelegram.fulfilled, (state, action) => {
        state.telegram = toCheckStatus(action.payload.done)
      })
      .addCase(checkTelegram.rejected, (state) => {
        state.telegram = 'pending'
      })
      .addCase(visitExtraLink.fulfilled, (state) => {
        state.extra = 'done'
      })
      .addCase(unlinkTwitch.fulfilled, (state) => {
        state.twitchLogin = null
        state.twitch = 'pending'
      })
      .addCase(checkTwitch.pending, (state) => {
        state.twitch = 'checking'
      })
      .addCase(checkTwitch.fulfilled, (state, action) => {
        state.twitch = toCheckStatus(action.payload.done)
      })
      .addCase(checkTwitch.rejected, (state) => {
        state.twitch = 'pending'
      })
  },
})

export default participationSlice.reducer
