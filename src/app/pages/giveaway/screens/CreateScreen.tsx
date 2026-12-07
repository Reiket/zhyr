import { useEffect } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useScreenNavigation } from '@base/core/hooks/useScreenNavigation'
import { draftChanged } from '@base/core/slices/draft/draft.slice'
import { draftSchema, type DraftFormValues } from '@base/constants/validation'
import { TopBar } from '@base/uiKit/TopBar/TopBar'
import { ChannelSection } from './create/ChannelSection'
import { SettingsSection } from './create/SettingsSection'
import { ConditionsSection } from './create/ConditionsSection'
import { PostBuilderSection } from './create/PostBuilderSection'

export function CreateScreen() {
  const dispatch = useAppDispatch()
  const go = useScreenNavigation()
  const savedDraft = useAppSelector((state) => state.draft.draft)

  const form = useForm<DraftFormValues>({
    resolver: zodResolver(draftSchema),
    defaultValues: savedDraft,
  })

  // Mirror every edit into the shared draft so the preview and other screens stay in sync.
  useEffect(() => {
    const subscription = form.watch(() => dispatch(draftChanged(form.getValues())))
    return () => subscription.unsubscribe()
  }, [form, dispatch])

  const onValid = (values: DraftFormValues) => {
    dispatch(draftChanged(values))
    go('preview')
  }

  return (
    <form className="create" onSubmit={form.handleSubmit(onValid)} noValidate>
      <TopBar title="Створити розіграш" onBack={() => go('home')} />
      <div className="create__body">
        <ChannelSection form={form} />
        <SettingsSection form={form} />
        <ConditionsSection form={form} />
        <PostBuilderSection form={form} />
      </div>
      <div className="create__footer">
        <button type="submit" className="create__submit">
          Перейти до прев&apos;ю
        </button>
      </div>
    </form>
  )
}
