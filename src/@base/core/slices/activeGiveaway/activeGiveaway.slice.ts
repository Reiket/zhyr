import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { AsyncStatus, GiveawayDetails, OrganizerParticipant, Winner } from '@base/constants/giveaway.types'
import {
  fetchGiveawayDetails,
  fetchParticipants,
  fetchWinners,
  finishGiveaway,
  updateGiveawayEndsAt,
  updateGiveawayPostText,
} from '@base/services/giveaway.service'

export type ActiveGiveawayState = {
  details: GiveawayDetails | null
  detailsStatus: AsyncStatus
  participants: OrganizerParticipant[]
  participantsStatus: AsyncStatus
  winners: Winner[]
  winnersStatus: AsyncStatus
}

const initialState: ActiveGiveawayState = {
  details: null,
  detailsStatus: 'idle',
  participants: [],
  participantsStatus: 'idle',
  winners: [],
  winnersStatus: 'idle',
}

export const loadGiveawayDetails = createAsyncThunk('activeGiveaway/loadDetails', (id: number) =>
  fetchGiveawayDetails(id),
)
export const loadParticipants = createAsyncThunk('activeGiveaway/loadParticipants', (id: number) =>
  fetchParticipants(id),
)
export const loadWinners = createAsyncThunk('activeGiveaway/loadWinners', (id: number) => fetchWinners(id))
export const savePostText = createAsyncThunk(
  'activeGiveaway/savePostText',
  ({ id, text }: { id: number; text: string }) => updateGiveawayPostText(id, text),
)
export const saveEndsAt = createAsyncThunk(
  'activeGiveaway/saveEndsAt',
  ({ id, endsAt }: { id: number; endsAt: string }) => updateGiveawayEndsAt(id, endsAt),
)
export const endGiveawayEarly = createAsyncThunk('activeGiveaway/finish', (id: number) => finishGiveaway(id))

const activeGiveawaySlice = createSlice({
  name: 'activeGiveaway',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadGiveawayDetails.pending, (state) => {
        state.detailsStatus = 'loading'
      })
      .addCase(loadGiveawayDetails.fulfilled, (state, action) => {
        state.details = action.payload
        state.detailsStatus = 'succeeded'
      })
      .addCase(loadGiveawayDetails.rejected, (state) => {
        state.detailsStatus = 'failed'
      })
      .addCase(loadParticipants.pending, (state) => {
        state.participantsStatus = 'loading'
      })
      .addCase(loadParticipants.fulfilled, (state, action) => {
        state.participants = action.payload
        state.participantsStatus = 'succeeded'
      })
      .addCase(loadParticipants.rejected, (state) => {
        state.participantsStatus = 'failed'
      })
      .addCase(loadWinners.pending, (state) => {
        state.winnersStatus = 'loading'
      })
      .addCase(loadWinners.fulfilled, (state, action) => {
        state.winners = action.payload
        state.winnersStatus = 'succeeded'
      })
      .addCase(loadWinners.rejected, (state) => {
        state.winnersStatus = 'failed'
      })
      .addCase(savePostText.fulfilled, (state, action) => {
        state.details = action.payload
      })
      .addCase(saveEndsAt.fulfilled, (state, action) => {
        state.details = action.payload
      })
      .addCase(endGiveawayEarly.fulfilled, (state, action) => {
        state.details = action.payload
      })
  },
})

export default activeGiveawaySlice.reducer
