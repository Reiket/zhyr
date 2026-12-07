import { useCallback } from 'react'
import { showToast, type ToastTone } from '../slices/app/app.slice'
import { useAppDispatch } from './useAppStore'

export function useNotify(): (message: string, tone?: ToastTone) => void {
  const dispatch = useAppDispatch()
  return useCallback((message: string, tone?: ToastTone) => dispatch(showToast(message, tone)), [dispatch])
}
