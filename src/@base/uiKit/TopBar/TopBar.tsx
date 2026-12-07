import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'

type TopBarProps = {
  title: string
  onBack?: () => void
  right?: ReactNode
}

export function TopBar({ title, onBack, right }: TopBarProps) {
  return (
    <header className="top-bar">
      {onBack ? (
        <button type="button" onClick={onBack} className="top-bar__back" aria-label="Назад">
          <ChevronLeft size={20} />
        </button>
      ) : (
        <span className="top-bar__spacer" />
      )}
      <h1 className="top-bar__title">{title}</h1>
      {right}
    </header>
  )
}
