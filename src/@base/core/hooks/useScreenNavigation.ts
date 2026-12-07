import { useCallback } from 'react'
import type { ScreenId } from '@base/constants/giveaway.types'
import { navigate } from '../slices/app/app.slice'
import { useAppDispatch } from './useAppStore'

export function useScreenNavigation(): (screen: ScreenId) => void {
  const dispatch = useAppDispatch()
  return useCallback((screen: ScreenId) => dispatch(navigate(screen)), [dispatch])
}
