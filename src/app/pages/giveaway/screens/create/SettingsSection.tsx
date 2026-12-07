import { CalendarClock, Minus, Plus, Users } from 'lucide-react'
import { Controller, type UseFormReturn } from 'react-hook-form'
import { PRIZES_MAX, PRIZES_MIN } from '@base/constants/giveaway'
import type { DraftFormValues } from '@base/constants/validation'
import { Card } from '@base/uiKit/Card/Card'
import { FieldErrorText } from '@base/uiKit/FieldErrorText/FieldErrorText'
import { SectionTitle } from '@base/uiKit/SectionTitle/SectionTitle'
import { Toggle } from '@base/uiKit/Toggle/Toggle'

export function SettingsSection({ form }: { form: UseFormReturn<DraftFormValues> }) {
  const { control } = form
  const { errors } = form.formState
  const prizes = form.watch('prizes')
  const referral = form.watch('referral')

  return (
    <section>
      <SectionTitle>Основні налаштування</SectionTitle>
      <Card className="stack stack--lg">
        <div className="stack stack--sm">
          <label htmlFor="title" className="create-label">
            Назва розіграшу
          </label>
          <input
            id="title"
            placeholder="Наприклад: Розіграш навушників"
            aria-invalid={errors.title ? true : undefined}
            className="input create-input"
            {...form.register('title')}
          />
          <FieldErrorText message={errors.title?.message} />
        </div>
        <div className="stack stack--sm">
          <label htmlFor="ends" className="create-label">
            Дата та час завершення
          </label>
          <div className="create-input-wrap">
            <CalendarClock size={16} className="create-input-wrap__icon" aria-hidden="true" />
            <input
              id="ends"
              type="datetime-local"
              aria-invalid={errors.endsAt ? true : undefined}
              className="input create-input create-input--icon create-input--date"
              {...form.register('endsAt')}
            />
          </div>
          <FieldErrorText message={errors.endsAt?.message} />
        </div>
        <div className="row row--between">
          <span id="prizes-label" className="create-label">
            Кількість призових місць
          </span>
          <div className="stepper" aria-labelledby="prizes-label">
            <button
              type="button"
              aria-label="Зменшити"
              onClick={() => form.setValue('prizes', Math.max(PRIZES_MIN, prizes - 1), { shouldDirty: true, shouldValidate: true })}
              className="stepper__button"
            >
              <Minus size={16} />
            </button>
            <span className="stepper__value" aria-live="polite">
              {prizes > 0 ? prizes : '—'}
            </span>
            <button
              type="button"
              aria-label="Збільшити"
              onClick={() => form.setValue('prizes', Math.min(PRIZES_MAX, prizes + 1), { shouldDirty: true, shouldValidate: true })}
              className="stepper__button"
            >
              <Plus size={16} />
            </button>
          </div>
        </div>
        <FieldErrorText message={errors.prizes?.message} />
        <div className="row row--between settings-row">
          <div className="row row--start">
            <Users size={16} className="settings-row__icon" aria-hidden="true" />
            <div>
              <p className="create-label">Реферальна програма</p>
              <p className="create-hint">{referral ? 'Увімкнено' : 'Вимкнено'} · +1 квиток за кожного друга</p>
            </div>
          </div>
          <Controller
            control={control}
            name="referral"
            render={({ field }) => (
              <Toggle checked={field.value} onChange={field.onChange} label="Реферальна програма" />
            )}
          />
        </div>
      </Card>
    </section>
  )
}
