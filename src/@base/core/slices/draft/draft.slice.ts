import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { AsyncStatus, GiveawayDraft } from '@base/constants/giveaway.types'
import { INITIAL_DRAFT } from '@base/constants/giveaway'
import {
  checkBotPermissions,
  createGiveaway,
  publishGiveaway,
  uploadGiveawayImage,
} from '@base/services/giveaway.service'
import type { RootState } from '@base/core/store'

export type BotPermission = 'idle' | 'checking' | 'granted' | 'denied'

export type DraftState = {
  draft: GiveawayDraft
  botPermission: BotPermission
  // Channel the latest check was started for; stale results for other channels are ignored
  checkedChannel: string | null
  // The post image picked by the user. Sent to the backend when the post is published
  image: File | null
  // Giveaway saved by an earlier, failed publish attempt. A retry reuses it instead of creating a duplicate
  savedGiveawayId: number | null
  publishStatus: AsyncStatus
}

const initialState: DraftState = {
  draft: INITIAL_DRAFT,
  // Nothing is verified until the user checks, even for the prefilled channel
  botPermission: 'idle',
  checkedChannel: null,
  image: null,
  savedGiveawayId: null,
  publishStatus: 'idle',
}

export const verifyBotPermissions = createAsyncThunk('draft/verifyBotPermissions', async (channel: string) => {
  const { isAdmin } = await checkBotPermissions(channel)
  return isAdmin
})

// Saves the giveaway, attaches the image if one was added, then posts it to the channel
export const publishDraft = createAsyncThunk(
  'draft/publishDraft',
  async ({ draft, image }: { draft: GiveawayDraft; image: File | null }, { dispatch, getState }) => {
    let giveawayId = (getState() as RootState).draft.savedGiveawayId
    if (giveawayId === null) {
      giveawayId = (await createGiveaway(draft)).id
      dispatch(giveawaySaved(giveawayId))
    }
    if (image) await uploadGiveawayImage(giveawayId, image)
    return publishGiveaway(giveawayId)
  },
)

const draftSlice = createSlice({
  name: 'draft',
  initialState,
  reducers: {
    draftChanged(state, action: PayloadAction<GiveawayDraft>) {
      state.draft = action.payload
      // An edited draft is a different giveaway from the one saved earlier
      state.savedGiveawayId = null
    },
    giveawaySaved(state, action: PayloadAction<number>) {
      state.savedGiveawayId = action.payload
    },
    botPermissionReset(state) {
      state.botPermission = 'idle'
      state.checkedChannel = null
    },
    imageSelected(state, action: PayloadAction<File | null>) {
      state.image = action.payload
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(verifyBotPermissions.pending, (state, action) => {
        state.botPermission = 'checking'
        state.checkedChannel = action.meta.arg
      })
      .addCase(verifyBotPermissions.fulfilled, (state, action) => {
        // The user may have changed the channel while the check was running
        if (state.checkedChannel !== action.meta.arg) return
        state.botPermission = action.payload ? 'granted' : 'denied'
      })
      .addCase(verifyBotPermissions.rejected, (state, action) => {
        if (state.checkedChannel !== action.meta.arg) return
        state.botPermission = 'idle'
      })
      .addCase(publishDraft.pending, (state) => {
        state.publishStatus = 'loading'
      })
      .addCase(publishDraft.fulfilled, (state) => {
        state.publishStatus = 'succeeded'
      })
      .addCase(publishDraft.rejected, (state) => {
        state.publishStatus = 'failed'
      })
  },
})

export const { draftChanged, giveawaySaved, botPermissionReset, imageSelected } = draftSlice.actions
export default draftSlice.reducer
