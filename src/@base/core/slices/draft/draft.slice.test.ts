// @vitest-environment node
import { describe, expect, it } from 'vitest'
import draftReducer, {
  botPermissionReset,
  draftChanged,
  giveawaySaved,
  imageSelected,
  verifyBotPermissions,
  type DraftState,
} from './draft.slice'
import { INITIAL_DRAFT } from '@base/constants/giveaway'

const initial = draftReducer(undefined, { type: 'init' })

describe('draft slice', () => {
  it('starts with nothing verified, no image, and no saved giveaway', () => {
    expect(initial.botPermission).toBe('idle')
    expect(initial.image).toBeNull()
    expect(initial.savedGiveawayId).toBeNull()
  })

  it('shows granted for the channel that was checked', () => {
    let state: DraftState = draftReducer(initial, verifyBotPermissions.pending('req-1', '@testzhyr'))
    expect(state.botPermission).toBe('checking')

    state = draftReducer(state, verifyBotPermissions.fulfilled(true, 'req-1', '@testzhyr'))
    expect(state.botPermission).toBe('granted')
  })

  it('ignores a result for a channel the user has already changed', () => {
    let state = draftReducer(initial, verifyBotPermissions.pending('req-1', '@old'))
    state = draftReducer(state, botPermissionReset())

    state = draftReducer(state, verifyBotPermissions.fulfilled(true, 'req-1', '@old'))
    expect(state.botPermission).toBe('idle')
  })

  it('keeps the newest check when two checks overlap', () => {
    let state = draftReducer(initial, verifyBotPermissions.pending('req-1', '@first'))
    state = draftReducer(state, verifyBotPermissions.pending('req-2', '@second'))

    state = draftReducer(state, verifyBotPermissions.fulfilled(false, 'req-1', '@first'))
    expect(state.botPermission).toBe('checking')

    state = draftReducer(state, verifyBotPermissions.fulfilled(false, 'req-2', '@second'))
    expect(state.botPermission).toBe('denied')
  })

  it('stores and clears the picked image', () => {
    const file = new File(['image'], 'post.png', { type: 'image/png' })
    let state = draftReducer(initial, imageSelected(file))
    expect(state.image).toBe(file)

    state = draftReducer(state, imageSelected(null))
    expect(state.image).toBeNull()
  })

  it('remembers a saved giveaway so a retry reuses it', () => {
    const state = draftReducer(initial, giveawaySaved(42))
    expect(state.savedGiveawayId).toBe(42)
  })

  it('forgets the saved giveaway once the draft is edited, since it no longer matches', () => {
    let state = draftReducer(initial, giveawaySaved(42))
    state = draftReducer(state, draftChanged({ ...INITIAL_DRAFT, title: 'Changed' }))
    expect(state.savedGiveawayId).toBeNull()
  })
})
