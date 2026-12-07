import { Lock, Send } from 'lucide-react'
import { Controller, type UseFormReturn } from 'react-hook-form'
import type { DraftFormValues } from '@base/constants/validation'
import { Card } from '@base/uiKit/Card/Card'
import { FieldErrorText } from '@base/uiKit/FieldErrorText/FieldErrorText'
import { SectionTitle } from '@base/uiKit/SectionTitle/SectionTitle'
import { Toggle } from '@base/uiKit/Toggle/Toggle'
import { TwitchIcon } from '@base/uiKit/TwitchIcon/TwitchIcon'
import { SocialsCard } from './SocialsCard'

export function ConditionsSection({ form }: { form: UseFormReturn<DraftFormValues> }) {
  const { control } = form
  const { errors } = form.formState
  const channel = form.watch('channel')
  const twitchEnabled = form.watch('twitchEnabled')

  return (
    <section>
      <SectionTitle>Умови участі</SectionTitle>
      <div className="stack">
        <Card className="row">
          <span className="condition-icon condition-icon--tg">
            <Send size={20} aria-hidden="true" />
          </span>
          <div className="condition-body">
            <p className="condition-title">Підписка на вказаний Telegram-канал</p>
            <p className="create-hint">{channel || '@канал'} · обов&apos;язкова умова</p>
          </div>
          <Lock size={16} className="condition-lock" aria-label="Заблоковано" />
        </Card>

        <Card className="stack">
          <div className="row">
            <span className="condition-icon condition-icon--twitch">
              <TwitchIcon size={20} />
            </span>
            <div className="condition-body">
              <p className="condition-title">Підписка на Twitch-канал</p>
              <p className="create-hint">Необов&apos;язкова умова</p>
            </div>
            <Controller
              control={control}
              name="twitchEnabled"
              render={({ field }) => (
                <Toggle checked={field.value} onChange={field.onChange} label="Підписка на Twitch" tone="twitch" />
              )}
            />
          </div>
          {twitchEnabled && (
            <div className="stack stack--sm fade-in">
              <label htmlFor="twitch" className="sr-only">
                Twitch-канал
              </label>
              <input
                id="twitch"
                placeholder="назва каналу на Twitch"
                aria-invalid={errors.twitchChannel ? true : undefined}
                className="input create-input create-input--twitch"
                {...form.register('twitchChannel')}
              />
              <FieldErrorText message={errors.twitchChannel?.message} />
              <p className="create-hint">
                Підписку перевіряємо через Twitch API після того, як учасник прив&apos;яже акаунт.
              </p>
            </div>
          )}
        </Card>

        <SocialsCard form={form} />
      </div>
    </section>
  )
}
