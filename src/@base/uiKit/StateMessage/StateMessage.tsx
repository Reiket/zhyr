import { LoaderCircle } from 'lucide-react'
import type { ReactNode } from 'react'

type StateMessageProps = {
  loading?: boolean
  children?: ReactNode
}

export function StateMessage({ loading = false, children }: StateMessageProps) {
  return (
    <div className="state-message" role={loading ? 'status' : 'alert'}>
      {loading && <LoaderCircle size={24} className="spin" aria-hidden="true" />}
      {children && <p className="state-message__text">{children}</p>}
    </div>
  )
}
