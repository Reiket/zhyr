import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Info, LoaderCircle } from 'lucide-react'
import { postTextSchema, type PostTextFormValues } from '@base/constants/validation'
import { useAppDispatch } from '@base/core/hooks/useAppStore'
import { useNotify } from '@base/core/hooks/useNotify'
import { savePostText } from '@base/core/slices/activeGiveaway/activeGiveaway.slice'
import { failureText } from '@base/services/http'
import { FieldErrorText } from '@base/uiKit/FieldErrorText/FieldErrorText'

type EditPostFormProps = {
  giveawayId: number
  postText: string
  onDone: () => void
}

export function EditPostForm({ giveawayId, postText, onDone }: EditPostFormProps) {
  const dispatch = useAppDispatch()
  const notify = useNotify()

  const form = useForm<PostTextFormValues>({
    resolver: zodResolver(postTextSchema),
    defaultValues: { text: postText },
  })
  const { errors, isSubmitting } = form.formState

  const onSubmit = form.handleSubmit(async ({ text }) => {
    try {
      await dispatch(savePostText({ id: giveawayId, text })).unwrap()
      notify('Пост оновлено через бота', 'success')
      onDone()
    } catch (error) {
      notify(failureText('Не вдалося оновити пост', error), 'error')
    }
  })

  return (
    <form onSubmit={onSubmit} noValidate>
      <div className="sheet-notice sheet-notice--info">
        <Info size={16} className="sheet-notice__icon sheet-notice__icon--tg" aria-hidden="true" />
        <span>Умови підписки не можна змінити після публікації. Бот оновить пост у каналі без втрати переглядів.</span>
      </div>
      <label htmlFor="edit-text" className="sr-only">
        Текст поста
      </label>
      <textarea
        id="edit-text"
        rows={5}
        aria-invalid={errors.text ? true : undefined}
        className="sheet-textarea"
        {...form.register('text')}
      />
      <FieldErrorText message={errors.text?.message} />
      <button type="submit" disabled={isSubmitting} className="sheet-submit">
        {isSubmitting && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
        Зберегти та оновити пост
      </button>
    </form>
  )
}
