import { BadgeCheck } from 'lucide-react'
import { Avatar } from '../Avatar/Avatar'

type MemberPassProps = {
  name?: string
  handle?: string
  since?: string
  memberNo?: string
}

export function MemberPass({
  name = 'Остап Дев',
  handle = '@ostap_dev',
  since = '2024',
  memberNo = '0142',
}: MemberPassProps) {
  return (
    <div className="member-pass">
      <div aria-hidden="true" className="member-pass__hairline" />
      <div className="member-pass__header">
        <Avatar name={name} className="member-pass__avatar" />
        <div className="member-pass__identity">
          <p className="member-pass__handle">
            {handle}
            <BadgeCheck size={16} className="member-pass__verified" aria-label="Підтверджений акаунт" />
          </p>
          <p className="member-pass__since">Учасник спільноти з {since}</p>
        </div>
        <div className="member-pass__number">
          <p className="member-pass__label">Member</p>
          <p className="member-pass__value">#{memberNo}</p>
        </div>
      </div>
      <div className="member-pass__footer">
        <span className="member-pass__status">
          <span className="member-pass__pulse">
            <span className="member-pass__pulse-ping" />
            <span className="member-pass__pulse-dot" />
          </span>
          Доступ підтверджено
        </span>
        <span className="member-pass__tg">TG · 48 213 907</span>
      </div>
    </div>
  )
}
