import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { ScreenId } from '@base/constants/giveaway.types'

export type ToastTone = 'success' | 'error' | 'info'
export type ToastMessage = { key: number; message: string; tone: ToastTone }

export type AppState = {
  screen: ScreenId
  activeGiveawayId: number
  toast: ToastMessage | null
}

const initialState: AppState = {
  screen: 'home',
  activeGiveawayId: 1,
  toast: null,
}

const appSlice = createSlice({
  name: 'app',
  initialState,
  reducers: {
    navigate(state, action: PayloadAction<ScreenId>) {
      state.screen = action.payload
    },
    selectGiveaway(state, action: PayloadAction<number>) {
      state.activeGiveawayId = action.payload
    },
    showToast: {
      reducer(state, action: PayloadAction<ToastMessage>) {
        state.toast = action.payload
      },
      prepare(message: string, tone: ToastTone = "info") {
        return { payload: { key: Date.now(), message, tone } }
      },
    },
    hideToast(state, action: PayloadAction<number>) {
      if (state.toast?.key === action.payload) {
        state.toast = null
      }
    },
  },
})

export const { navigate, selectGiveaway, showToast, hideToast } = appSlice.actions
export default appSlice.reducer
