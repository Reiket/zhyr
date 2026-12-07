import { createAsyncThunk, createSlice } from '@reduxjs/toolkit'
import type { AsyncStatus, CurrentUser } from '@base/constants/giveaway.types'
import { fetchCurrentUser } from '@base/services/giveaway.service'

export type UserState = {
  data: CurrentUser | null
  status: AsyncStatus
}

const initialState: UserState = {
  data: null,
  status: 'idle',
}

export const loadCurrentUser = createAsyncThunk('user/load', () => fetchCurrentUser())

const userSlice = createSlice({
  name: 'user',
  initialState,
  reducers: {},
  extraReducers: (builder) => {
    builder
      .addCase(loadCurrentUser.pending, (state) => {
        state.status = 'loading'
      })
      .addCase(loadCurrentUser.fulfilled, (state, action) => {
        state.data = action.payload
        state.status = 'succeeded'
      })
      .addCase(loadCurrentUser.rejected, (state) => {
        state.status = 'failed'
      })
  },
})

export default userSlice.reducer
