import { CheckCircle2, LoaderCircle, Send, XCircle } from 'lucide-react'
import { Controller, type UseFormReturn } from 'react-hook-form'
import type { DraftFormValues } from '@base/constants/validation'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useNotify } from '@base/core/hooks/useNotify'
import { normalizeChannel } from '@base/core/utils/channel'
import { botPermissionReset, verifyBotPermissions } from '@base/core/slices/draft/draft.slice'
import { Card } from '@base/uiKit/Card/Card'
import { FieldErrorText } from '@base/uiKit/FieldErrorText/FieldErrorText'
import { SectionTitle } from '@base/uiKit/SectionTitle/SectionTitle'

export function ChannelSection({ form }: { form: UseFormReturn<DraftFormValues> }) {
  const dispatch = useAppDispatch()
  const notify = useNotify()
  const botPermission = useAppSelector((state) => state.draft.botPermission)
  const { errors } = form.formState

  // "Not an admin" shows in the status box below; the toast is only for request failures
  const verify = () => {
    dispatch(verifyBotPermissions(form.getValues('channel')))
      .unwrap()
      .catch(() => notify('Не вдалося перевірити права бота', 'error'))
  }

  return (
    <section>
      <SectionTitle>Цільовий Telegram-канал</SectionTitle>
      <Card className="stack">
        <label className="sr-only" htmlFor="channel">
          Юзернейм каналу
        </label>
        <div className="create-input-wrap">
          <Send size={16} className="create-input-wrap__icon create-input-wrap__icon--tg" />
          <Controller
            control={form.control}
            name="channel"
            render={({ field }) => (
              <input
                id="channel"
                placeholder="Введіть ваш @username"
                aria-invalid={errors.channel ? true : undefined}
                className="input create-input create-input--icon"
                name={field.name}
                ref={field.ref}
                onBlur={field.onBlur}
                value={field.value}
                onChange={(event) => {
                  field.onChange(normalizeChannel(event.target.value))
                  dispatch(botPermissionReset())
                }}
              />
            )}
          />
        </div>
        <FieldErrorText message={errors.channel?.message} />
        <p className="create-hint">Або перешліть боту будь-який пост із каналу.</p>
        <button
          type="button"
          onClick={verify}
          disabled={botPermission === 'checking'}
          className="create-check"
        >
          {botPermission === 'checking' && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
          Перевірити права бота
        </button>
        {botPermission === 'granted' && (
          <div className="create-status create-status--success fade-in">
            <CheckCircle2 size={16} className="create-status__icon" aria-hidden="true" />
            <span>Бот є адміністратором (права на публікацію підтверджено)</span>
          </div>
        )}
        {botPermission === 'denied' && (
          <div className="create-status create-status--danger fade-in" role="alert">
            <XCircle size={16} className="create-status__icon" aria-hidden="true" />
            <span>
              Бот не є адміністратором цього каналу або не доданий до нього. Додайте бота в адміністратори з правом
              публікації та перевірте знову.
            </span>
          </div>
        )}
      </Card>
    </section>
  )
}
