import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { LoaderCircle } from 'lucide-react'
import { endsAtSchema, type EndsAtFormValues } from '@base/constants/validation'
import { useAppDispatch } from '@base/core/hooks/useAppStore'
import { useNotify } from '@base/core/hooks/useNotify'
import { saveEndsAt } from '@base/core/slices/activeGiveaway/activeGiveaway.slice'
import { failureText } from '@base/services/http'
import { toLocalDateTimeInput } from '@base/core/utils/format'
import { FieldErrorText } from '@base/uiKit/FieldErrorText/FieldErrorText'

type ChangeDateFormProps = {
  giveawayId: number
  endsAt: string
  onDone: () => void
}

export function ChangeDateForm({ giveawayId, endsAt, onDone }: ChangeDateFormProps) {
  const dispatch = useAppDispatch()
  const notify = useNotify()

  const form = useForm<EndsAtFormValues>({
    resolver: zodResolver(endsAtSchema),
    // The server sends UTC; a datetime input only accepts local YYYY-MM-DDTHH:mm
    defaultValues: { endsAt: toLocalDateTimeInput(new Date(endsAt)) },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      await dispatch(saveEndsAt({ id: giveawayId, endsAt: values.endsAt })).unwrap()
      notify('Дату завершення змінено', 'success')
      onDone()
    } catch (error) {
      notify(failureText('Не вдалося змінити дату', error), 'error')
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate>
      <label htmlFor="new-date" className="sheet-label">
        Нова дата та час
      </label>
      <input
        id="new-date"
        type="datetime-local"
        aria-invalid={errors.endsAt ? true : undefined}
        className="sheet-input sheet-input--date"
        {...form.register('endsAt')}
      />
      <FieldErrorText message={errors.endsAt?.message} />
      <button type="submit" disabled={isSubmitting} className="sheet-submit">
        {isSubmitting && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
        Зберегти
      </button>
    </form>
  )
}
