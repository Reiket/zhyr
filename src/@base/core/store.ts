import { configureStore } from '@reduxjs/toolkit'
import appReducer from './slices/app/app.slice'
import draftReducer from './slices/draft/draft.slice'
import giveawaysReducer from './slices/giveaways/giveaways.slice'
import activeGiveawayReducer from './slices/activeGiveaway/activeGiveaway.slice'
import participationReducer from './slices/participation/participation.slice'
import userReducer from './slices/user/user.slice'

export const store = configureStore({
  reducer: {
    app: appReducer,
    draft: draftReducer,
    giveaways: giveawaysReducer,
    activeGiveaway: activeGiveawayReducer,
    participation: participationReducer,
    user: userReducer,
  },
  middleware: (getDefaultMiddleware) =>
    getDefaultMiddleware({
      serializableCheck: {
        // The post image is a File, kept in the draft until the post is published
        ignoredActionPaths: ['payload', 'meta.arg'],
        ignoredPaths: ['draft.image'],
      },
    }),
})

export type RootState = ReturnType<typeof store.getState>
export type AppDispatch = typeof store.dispatch
