import clsx from 'clsx'
import type { CSSProperties } from 'react'
import { initials } from '@base/core/utils/format'

const HUES = [210, 265, 160, 30, 340, 190]

export function Avatar({ name, className }: { name: string; className?: string }) {
  const hue = HUES[name.length % HUES.length]
  const style: CSSProperties = {
    background: `linear-gradient(135deg, hsl(${hue} 60% 50%), hsl(${hue + 30} 55% 38%))`,
  }

  return (
    <span aria-hidden="true" className={clsx('avatar', className)} style={style}>
      {initials(name)}
    </span>
  )
}
