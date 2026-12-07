import { useEffect, type ReactNode } from 'react'

type SheetProps = {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}

export function Sheet({ open, onClose, title, children }: SheetProps) {
  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null

  return (
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Закрити" className="sheet__backdrop" onClick={onClose} />
      <div className="sheet__panel">
        <div className="sheet__handle" />
        <h3 className="sheet__title">{title}</h3>
        {children}
      </div>
    </div>
  )
}
