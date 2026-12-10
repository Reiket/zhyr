import { useEffect, useState, type ReactNode } from 'react'
import { Check, CheckCircle2, Copy, ExternalLink, LoaderCircle, PartyPopper, Send, Share2, Trophy } from 'lucide-react'
import { COPY_FEEDBACK_MS } from '@base/constants/ui'
import type { CheckStatus } from '@base/constants/giveaway.types'
import { CHECK_ERROR_MESSAGES, CHECK_FAILED_MESSAGE } from '@base/constants/giveaway'
import { failureText } from '@base/services/http'
import { openExternalLink, shareLink } from '@base/core/telegram'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useCountdown } from '@base/core/hooks/useCountdown'
import { useNotify } from '@base/core/hooks/useNotify'
import { useScreenNavigation } from '@base/core/hooks/useScreenNavigation'
import { loadGiveawayDetails } from '@base/core/slices/activeGiveaway/activeGiveaway.slice'
import {
  checkTelegram,
  checkTwitch,
  unlinkTwitch,
  visitExtraLink,
  linkTwitch,
  loadParticipation,
} from '@base/core/slices/participation/participation.slice'
import { pad, pluralTickets } from '@base/core/utils/format'
import { Card } from '@base/uiKit/Card/Card'
import { Segmented } from '@base/uiKit/Segmented/Segmented'
import { StateMessage } from '@base/uiKit/StateMessage/StateMessage'
import { TopBar } from '@base/uiKit/TopBar/TopBar'
import { TwitchIcon } from '@base/uiKit/TwitchIcon/TwitchIcon'

type ParticipationTab = 'conditions' | 'referral'

function StateIcon({ state, step }: { state: CheckStatus; step: number }) {
  return (
    <span className={state === 'done' ? 'step-icon step-icon--done' : 'step-icon'}>
      {state === 'done' ? <Check size={16} /> : step}
    </span>
  )
}

function CheckButton({ state, onClick }: { state: CheckStatus; onClick: () => void }) {
  if (state === 'done') {
    return (
      <span className="check-done">
        <CheckCircle2 size={16} /> Перевірено
      </span>
    )
  }

  return (
    <button type="button" onClick={onClick} disabled={state === 'checking'} className="check-button">
      {state === 'checking' && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
      Перевірити
    </button>
  )
}

function ConditionCard({ done, children }: { done: boolean; children: ReactNode }) {
  return <Card className={done ? 'condition-card condition-card--done' : 'condition-card'}>{children}</Card>
}

export function ParticipantScreen() {
  const dispatch = useAppDispatch()
  const go = useScreenNavigation()
  const notify = useNotify()
  const activeId = useAppSelector((state) => state.app.activeGiveawayId)
  const details = useAppSelector((state) => state.activeGiveaway.details)
  const participation = useAppSelector((state) => state.participation)
  const [tab, setTab] = useState<ParticipationTab>('conditions')
  const [copied, setCopied] = useState(false)
  const countdown = useCountdown(details?.endsAt ?? '')

  useEffect(() => {
    dispatch(loadGiveawayDetails(activeId))
    dispatch(loadParticipation(activeId))
  }, [dispatch, activeId])

  const timerParts: [number, string][] = [
    [countdown.d, 'дн'],
    [countdown.h, 'год'],
    [countdown.m, 'хв'],
    [countdown.s, 'сек'],
  ]
  const hasExtraLinks = (details?.socials.length ?? 0) > 0
  const allDone =
    participation.telegram === 'done' &&
    participation.twitch === 'done' &&
    (!hasExtraLinks || participation.extra === 'done')
  const totalTickets = participation.baseTickets + participation.referralBonus

  const runTelegramCheck = () => {
    dispatch(checkTelegram(activeId))
      .unwrap()
      .then(({ done }) => {
        // Reload so the ticket count reflects the new participant row
        dispatch(loadParticipation(activeId))
        notify(
          done ? 'Підписку підтверджено' : 'Підписку не знайдено. Підпишіться на канал і натисніть «Перевірити»',
          done ? 'success' : 'error',
        )
      })
      .catch((code: string) => notify(CHECK_ERROR_MESSAGES[code] ?? CHECK_FAILED_MESSAGE, 'error'))
  }

  const openChannel = () => {
    openExternalLink(`https://t.me/${(details?.channel ?? '').replace(/^@/, '')}`)
  }

  // Shares the personal referral link without leaving the app when the platform allows it
  const shareReferralLink = async () => {
    if (!participation.referralLink) {
      notify('Реферальне посилання ще недоступне', 'error')
      return
    }
    try {
      const text = `Долучайся до розіграшу «${details?.title ?? ''}»!`
      const result = await shareLink(participation.referralLink, text)
      if (result === 'copied') notify('Посилання скопійовано', 'success')
    } catch (error) {
      notify(failureText('Не вдалося поділитися посиланням', error), 'error')
    }
  }

  const openExtraLink = () => {
    const link = details?.socials[0]
    dispatch(visitExtraLink(activeId))
      .unwrap()
      .then(() => {
        if (link) openExternalLink(link.url)
      })
      .catch((code: string) => notify(CHECK_ERROR_MESSAGES[code] ?? CHECK_FAILED_MESSAGE, 'error'))
  }

  const linkTwitchAccount = () => {
    dispatch(linkTwitch(activeId))
      .unwrap()
      .catch(() => notify('Не вдалося прив’язати Twitch', 'error'))
  }

  const unlinkTwitchAccount = () => {
    dispatch(unlinkTwitch())
      .unwrap()
      .then(() => {
        dispatch(loadParticipation(activeId))
        notify('Twitch відв’язано', 'success')
      })
      .catch(() => notify('Не вдалося відв’язати Twitch', 'error'))
  }

  const runTwitchCheck = () => {
    if (!participation.twitchLogin) {
      notify(CHECK_ERROR_MESSAGES.twitch_not_linked, 'error')
      return
    }
    dispatch(checkTwitch(activeId))
      .unwrap()
      .then(({ done }) => {
        dispatch(loadParticipation(activeId))
        notify(
          done ? 'Підписку на Twitch підтверджено' : 'Ви ще не підписані на Twitch-канал. Підпишіться і натисніть «Перевірити»',
          done ? 'success' : 'error',
        )
      })
      .catch((code: string) => notify(CHECK_ERROR_MESSAGES[code] ?? CHECK_FAILED_MESSAGE, 'error'))
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(participation.referralLink)
    } catch {
      // Clipboard access can be denied; the feedback below still confirms the action.
    }
    setCopied(true)
    notify('Посилання скопійовано', 'success')
    setTimeout(() => setCopied(false), COPY_FEEDBACK_MS)
  }

  const ready = details !== null && participation.status === 'succeeded'

  return (
    <div className="participant">
      <TopBar title="Сторінка участі" onBack={() => go('list')} />

      {!ready && (
        <StateMessage loading={participation.status !== 'failed'}>
          {participation.status === 'failed' ? 'Не вдалося завантажити сторінку участі' : undefined}
        </StateMessage>
      )}

      {ready && (
        <div className="participant__body">
          <section className="participant__hero grain glow">
            <div className="participant__hero-top">
              <span className="participant__prizes">
                <Trophy size={14} className="participant__prizes-icon" /> {details.prizes} призових місця
              </span>
              <span className="participant__channel">{details.channel}</span>
            </div>
            <h2 className="participant__title">{details.title}</h2>
            <div className="participant__timer" role="timer" aria-label="До завершення">
              {timerParts.map(([value, label]) => (
                <div key={label} className="participant__timer-cell">
                  <p className="participant__timer-value">{pad(value)}</p>
                  <p className="participant__timer-label">{label}</p>
                </div>
              ))}
            </div>
          </section>

          <Segmented<ParticipationTab>
            value={tab}
            onChange={setTab}
            options={[
              { value: 'conditions', label: 'Умови участі' },
              { value: 'referral', label: 'Реферальна програма' },
            ]}
          />

          {tab === 'conditions' ? (
            <div className="stack fade-in">
              <p className="create-hint">
                Виконайте кроки по порядку. Після кожного натисніть «Перевірити», інакше участь не зарахується.
              </p>
              <ConditionCard done={participation.telegram === 'done'}>
                <div className="row">
                  <StateIcon state={participation.telegram} step={1} />
                  <div className="condition-body">
                    <p className="condition-title">Telegram-канал {details.channel}</p>
                    <p className="create-hint">Підпишіться на канал організатора, потім натисніть «Перевірити»</p>
                  </div>
                  <Send size={16} className="participant__icon participant__icon--tg" />
                </div>
                <div className="participant__pair">
                  <button
                    type="button"
                    onClick={openChannel}
                    disabled={participation.telegram === 'done'}
                    className="participant__subscribe"
                  >
                    {participation.telegram === 'done' ? (
                      <>
                        <Check size={14} aria-hidden="true" /> Підписано
                      </>
                    ) : (
                      'Підписатися'
                    )}
                  </button>
                  <CheckButton state={participation.telegram} onClick={runTelegramCheck} />
                </div>
              </ConditionCard>

              <ConditionCard done={participation.twitch === 'done'}>
                <div className="row">
                  <StateIcon state={participation.twitch} step={2} />
                  <div className="condition-body">
                    <p className="condition-title">Twitch-канал {details.twitchChannel}</p>
                    <p className="create-hint">1 Twitch-акаунт = 1 Telegram-акаунт. Прив’яжіть його і натисніть «Перевірити»</p>
                    {participation.twitchLogin && (
                      <button type="button" onClick={unlinkTwitchAccount} className="participant__unlink">
                        Відв’язати Twitch
                      </button>
                    )}
                  </div>
                  <TwitchIcon size={16} className="participant__icon participant__icon--twitch" />
                </div>
                <div className="participant__pair">
                  <button
                    type="button"
                    onClick={linkTwitchAccount}
                    disabled={participation.twitchLogin !== null}
                    className="participant__twitch-link"
                  >
                    <TwitchIcon size={16} />
                    {participation.twitchLogin ? 'Прив’язано' : 'Привязати'}
                  </button>
                  <CheckButton state={participation.twitch} onClick={runTwitchCheck} />
                </div>
              </ConditionCard>

              {hasExtraLinks && (
                <ConditionCard done={participation.extra === 'done'}>
                  <div className="row">
                    <StateIcon state={participation.extra} step={3} />
                    <div className="condition-body">
                      <p className="condition-title">Додаткове посилання</p>
                      <p className="create-hint">{details.socials.map((link) => link.platform).join(' / ')}</p>
                    </div>
                    <button
                      type="button"
                      onClick={openExtraLink}
                      disabled={participation.extra === 'done'}
                      className="participant__visit"
                    >
                      {participation.extra === 'done' ? (
                        <>
                          <Check size={14} aria-hidden="true" /> Виконано
                        </>
                      ) : (
                        <>
                          Перейти <ExternalLink size={14} />
                        </>
                      )}
                    </button>
                  </div>
                </ConditionCard>
              )}

              {allDone ? (
                <div className="participant__success">
                  <PartyPopper size={28} className="participant__success-icon" />
                  <div>
                    <p className="participant__success-title">
                      Ви берете участь! Ваш баланс: {totalTickets} {pluralTickets(totalTickets)}
                    </p>
                    <p className="participant__success-hint">
                      {participation.baseTickets} базовий + {participation.referralBonus} за друзів
                    </p>
                  </div>
                </div>
              ) : (
                <p className="participant__pending">Виконайте всі умови, щоб отримати квиток</p>
              )}
            </div>
          ) : allDone ? (
            <div className="stack fade-in">
              <Card className="stack">
                <p className="create-label">Ваше реферальне посилання</p>
                <p className="create-hint">+1 квиток за кожного друга, який виконає умови</p>
                <code className="participant__link">{participation.referralLink}</code>
                <div className="participant__pair">
                  <button
                    type="button"
                    onClick={shareReferralLink}
                    className="participant__invite"
                  >
                    <Share2 size={16} /> Запросити друга
                  </button>
                  <button type="button" onClick={copyLink} className="participant__copy">
                    {copied ? <Check size={16} className="participant__copy-icon--done" /> : <Copy size={16} />}
                    {copied ? 'Скопійовано' : 'Скопіювати'}
                  </button>
                </div>
              </Card>
              <dl className="participant__stats">
                {[
                  ['Запрошено друзів', String(participation.referralFriends)],
                  ['Бонусних квитків', `+${participation.referralBonus}`],
                  ['Всього учасників', participation.totalParticipants.toLocaleString('en-US')],
                ].map(([label, value]) => (
                  <Card key={label} className="stat-card stat-card--compact grain">
                    <dd className="stat-card__value stat-card__value--small">{value}</dd>
                    <dt className="stat-card__caption">{label}</dt>
                  </Card>
                ))}
              </dl>
            </div>
          ) : (
            <p className="participant__pending">Реферальна програма відкриється, коли виконаєте всі умови</p>
          )}
        </div>
      )}
    </div>
  )
}
