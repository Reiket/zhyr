import clsx from 'clsx'

type ToggleProps = {
  checked: boolean
  onChange?: (value: boolean) => void
  label: string
  disabled?: boolean
  tone?: 'tg' | 'twitch'
}

export function Toggle({ checked, onChange, label, disabled, tone = 'tg' }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange?.(!checked)}
      className={clsx('toggle', checked && ['toggle--on', `toggle--${tone}`])}
    >
      <span className="toggle__thumb" />
    </button>
  )
}
