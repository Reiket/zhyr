export function FieldErrorText({ message }: { message?: string }) {
  if (!message) return null

  return (
    <p className="field__message field__message--error" role="alert">
      {message}
    </p>
  )
}
