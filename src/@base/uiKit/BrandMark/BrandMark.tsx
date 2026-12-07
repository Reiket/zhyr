import clsx from 'clsx'
import logoSlate from '@assets/images/logo-slate.png'

export function BrandMark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <span className={clsx('brand-mark', className)} style={{ width: size, height: size }}>
      <img src={logoSlate} alt="Slate" className="brand-mark__image" />
    </span>
  )
}
