import { zodResolver } from '@hookform/resolvers/zod'
import { Plus, Trash2 } from 'lucide-react'
import { Controller, useForm, type UseFormReturn } from 'react-hook-form'
import { SOCIAL_PLATFORMS } from '@base/constants/giveaway'
import { socialLinkSchema, type DraftFormValues, type SocialFormValues } from '@base/constants/validation'
import { Card } from '@base/uiKit/Card/Card'
import { FieldErrorText } from '@base/uiKit/FieldErrorText/FieldErrorText'
import { Toggle } from '@base/uiKit/Toggle/Toggle'

export function SocialsCard({ form }: { form: UseFormReturn<DraftFormValues> }) {
  const socials = form.watch('socials')
  const enabled = form.watch('extraLinksEnabled')
  const { errors } = form.formState

  const socialForm = useForm<SocialFormValues>({
    resolver: zodResolver(socialLinkSchema),
    defaultValues: { platform: 'Instagram', url: '' },
  })
  const socialErrors = socialForm.formState.errors

  const addSocial = socialForm.handleSubmit((values) => {
    const socials = form.getValues('socials')
    const nextId = Math.max(0, ...socials.map((social) => social.id)) + 1
    form.setValue('socials', [...socials, { id: nextId, platform: values.platform, url: values.url }], {
      shouldDirty: true,
      shouldValidate: true,
    })
    socialForm.reset({ platform: values.platform, url: '' })
  })

  const removeSocial = (id: number) => {
    form.setValue(
      'socials',
      form.getValues('socials').filter((social) => social.id !== id),
      { shouldDirty: true, shouldValidate: true },
    )
  }

  return (
    <Card className="stack">
      <div className="row">
        <div className="condition-body">
          <p className="create-label">Додаткові соцмережі</p>
          <p className="create-hint">
            {enabled ? 'Учасник побачить кнопку «Перейти»' : 'Необов’язково. Увімкніть, щоб додати посилання'}
          </p>
        </div>
        <Controller
          control={form.control}
          name="extraLinksEnabled"
          render={({ field }) => (
            <Toggle checked={field.value} onChange={field.onChange} label="Додаткові соцмережі" />
          )}
        />
      </div>

      {enabled && (
        <>
          {socials.map((social) => (
            <div key={social.id} className="social-item">
              <span className="social-item__platform">{social.platform}</span>
              <span className="social-item__url">{social.url}</span>
              <button
                type="button"
                aria-label={`Видалити ${social.platform}`}
                onClick={() => removeSocial(social.id)}
                className="social-item__remove"
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
          <div className="social-add">
            <label htmlFor="platform" className="sr-only">
              Платформа
            </label>
            <select id="platform" className="input create-input create-input--select" {...socialForm.register('platform')}>
              {SOCIAL_PLATFORMS.map((platform) => (
                <option key={platform}>{platform}</option>
              ))}
            </select>
            <label htmlFor="social-url" className="sr-only">
              Посилання
            </label>
            <input
              id="social-url"
              placeholder="https://..."
              aria-invalid={socialErrors.url ? true : undefined}
              className="input create-input create-input--grow"
              {...socialForm.register('url')}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  addSocial()
                }
              }}
            />
            <button type="button" onClick={() => addSocial()} aria-label="Додати посилання" className="social-add__button">
              <Plus size={16} />
            </button>
          </div>
          <FieldErrorText message={socialErrors.url?.message ?? socialErrors.platform?.message} />
          <FieldErrorText message={errors.socials?.message} />
        </>
      )}
    </Card>
  )
}
