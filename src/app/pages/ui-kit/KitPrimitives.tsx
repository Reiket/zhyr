import type { ReactNode } from 'react'
import clsx from 'clsx'

export function KitSection({
  id,
  index,
  title,
  description,
  children,
}: {
  id: string
  index: string
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="kit-section">
      <div className="kit-section__header">
        <div>
          <p className="kit-section__index">{index}</p>
          <h2 id={`${id}-title`} className="kit-section__title">
            {title}
          </h2>
        </div>
        <p className="kit-section__description">{description}</p>
      </div>
      {children}
    </section>
  )
}

export function Specimen({
  label,
  className,
  children,
}: {
  label: string
  className?: string
  children: ReactNode
}) {
  return (
    <figure className={clsx('specimen', className)}>
      <div className="specimen__body grain">{children}</div>
      <figcaption className="specimen__label">{label}</figcaption>
    </figure>
  )
}

export function Swatch({
  name,
  token,
  value,
  light,
}: {
  name: string
  token: string
  value: string
  light?: boolean
}) {
  return (
    <div className="swatch">
      <div className={clsx('swatch__color', light && 'swatch__color--light')} style={{ background: value }}>
        {name}
      </div>
      <div className="swatch__meta">
        <span>{token}</span>
        <span className="swatch__value">{value}</span>
      </div>
    </div>
  )
}
