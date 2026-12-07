import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { AsyncStatus, JoinedGiveaway, MyGiveaway } from '@base/constants/giveaway.types'
import { fetchJoinedGiveaways, fetchMyGiveaways } from '@base/services/giveaway.service'

export type GiveawayListState<T> = {
  items: T[]
  status: AsyncStatus
}

export type GiveawaysState = {
  mine: GiveawayListState<MyGiveaway>
  joined: GiveawayListState<JoinedGiveaway>
}

const initialState: GiveawaysState = {
  mine: { items: [], status: 'idle' },
  joined: { items: [], status: 'idle' },
}

export const loadMyGiveaways = createAsyncThunk('giveaways/loadMine', () => fetchMyGiveaways())
export const loadJoinedGiveaways = createAsyncThunk('giveaways/loadJoined', () => fetchJoinedGiveaways())

const giveawaysSlice = createSlice({
  name: 'giveaways',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadMyGiveaways.pending, (state) => {
        state.mine.status = 'loading'
      })
      .addCase(loadMyGiveaways.fulfilled, (state, action) => {
        state.mine = { items: action.payload, status: 'succeeded' }
      })
      .addCase(loadMyGiveaways.rejected, (state) => {
        state.mine.status = 'failed'
      })
      .addCase(loadJoinedGiveaways.pending, (state) => {
        state.joined.status = 'loading'
      })
      .addCase(loadJoinedGiveaways.fulfilled, (state, action) => {
        state.joined = { items: action.payload, status: 'succeeded' }
      })
      .addCase(loadJoinedGiveaways.rejected, (state) => {
        state.joined.status = 'failed'
      })
  },
})

export default giveawaysSlice.reducer
