import clsx from 'clsx'

export function StatusBadge({ active }: { active: boolean }) {
  return (
    <span className={clsx('status-badge', active ? 'status-badge--active' : 'status-badge--finished')}>
      <span className={clsx('status-badge__dot', active && 'status-badge__dot--pulse')} />
      {active ? 'Активний' : 'Завершений'}
    </span>
  )
}
