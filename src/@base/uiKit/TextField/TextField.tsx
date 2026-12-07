import clsx from 'clsx'
import { useId, type InputHTMLAttributes, type ReactNode } from 'react'

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  hint?: string
  error?: string
  icon?: ReactNode
}

export function TextField({ label, hint, error, icon, className, id, ...props }: TextFieldProps) {
  const autoId = useId()
  const inputId = id ?? autoId
  const messageId = `${inputId}-message`

  return (
    <div className="field">
      <label htmlFor={inputId} className="field__label">
        {label}
      </label>
      <div className="field__control">
        {icon && <span className="field__icon">{icon}</span>}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={hint || error ? messageId : undefined}
          className={clsx('input', 'field__input', icon && 'field__input--icon', className)}
          {...props}
        />
      </div>
      {(error || hint) && (
        <p id={messageId} className={clsx('field__message', error && 'field__message--error')}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}
