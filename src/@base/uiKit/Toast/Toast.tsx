import clsx from 'clsx'
import { CheckCircle2, Info, XCircle } from 'lucide-react'
import type { ToastTone } from '@base/core/slices/app/app.slice'

const TONE_ICON = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
} as const

export function Toast({ message, tone = 'info' }: { message: string | null; tone?: ToastTone }) {
  if (!message) return null

  const Icon = TONE_ICON[tone]

  return (
    <div role={tone === 'error' ? 'alert' : 'status'} className={clsx('toast', `toast--${tone}`)}>
      <Icon size={18} aria-hidden="true" className="toast__icon" />
      <span>{message}</span>
    </div>
  )
}
