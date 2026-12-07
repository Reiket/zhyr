import clsx from 'clsx'
import logoSlate from '@assets/images/logo-slate.png'
import { pluralPlaces } from '@base/core/utils/format'

export function GiveawayBanner({ prizes, className }: { prizes: number; className?: string }) {
  return (
    <div className={clsx('banner', className)}>
      <div className="banner__glow" />
      <img src={logoSlate} alt="" className="banner__image" />
      <div className="banner__footer">
        <span className="banner__tag banner__tag--label">Розіграш</span>
        <span className="banner__tag">
          {prizes} {pluralPlaces(prizes)}
        </span>
      </div>
    </div>
  )
}
