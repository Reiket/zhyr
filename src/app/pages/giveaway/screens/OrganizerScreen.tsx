import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarClock, Eye, Flag, LoaderCircle, PencilLine, Search, Ticket, Users } from 'lucide-react'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useNotify } from '@base/core/hooks/useNotify'
import { useScreenNavigation } from '@base/core/hooks/useScreenNavigation'
import {
  endGiveawayEarly,
  loadGiveawayDetails,
  loadParticipants,
} from '@base/core/slices/activeGiveaway/activeGiveaway.slice'
import { pluralTickets } from '@base/core/utils/format'
import { Avatar } from '@base/uiKit/Avatar/Avatar'
import { Card } from '@base/uiKit/Card/Card'
import { SectionTitle } from '@base/uiKit/SectionTitle/SectionTitle'
import { Sheet } from '@base/uiKit/Sheet/Sheet'
import { StateMessage } from '@base/uiKit/StateMessage/StateMessage'
import { StatusBadge } from '@base/uiKit/StatusBadge/StatusBadge'
import { Toggle } from '@base/uiKit/Toggle/Toggle'
import { TopBar } from '@base/uiKit/TopBar/TopBar'
import { ChangeDateForm } from './organizer/ChangeDateForm'
import { EditPostForm } from './organizer/EditPostForm'

type SheetKind = 'edit' | 'date' | 'end' | null

export function OrganizerScreen() {
  const dispatch = useAppDispatch()
  const go = useScreenNavigation()
  const notify = useNotify()
  const activeId = useAppSelector((state) => state.app.activeGiveawayId)
  const { details, detailsStatus, participants, participantsStatus } = useAppSelector((state) => state.activeGiveaway)
  const [query, setQuery] = useState('')
  const [sheet, setSheet] = useState<SheetKind>(null)
  const [ending, setEnding] = useState(false)

  useEffect(() => {
    dispatch(loadGiveawayDetails(activeId))
    dispatch(loadParticipants(activeId))
  }, [dispatch, activeId])

  const closeSheet = useCallback(() => setSheet(null), [])

  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    return participants
      .filter((p) => !q || p.handle.toLowerCase().includes(q) || p.name.toLowerCase().includes(q))
      .sort((a, b) => b.base + b.referrals - (a.base + a.referrals))
  }, [participants, query])

  const endEarly = () => {
    setEnding(true)
    dispatch(endGiveawayEarly(activeId))
      .unwrap()
      .then(() => {
        setSheet(null)
        go('results')
      })
      .catch(() => notify('Не вдалося завершити розіграш', 'error'))
      .finally(() => setEnding(false))
  }

  return (
    <div className="organizer">
      <TopBar title="Кабінет організатора" onBack={() => go('list')} />

      {!details && <StateMessage loading={detailsStatus !== 'failed'}>{detailsStatus === 'failed' ? 'Не вдалося завантажити розіграш' : undefined}</StateMessage>}

      {details && (
        <div className="organizer__body">
          <div className="stack">
            <div className="organizer__header">
              <div>
                <h2 className="organizer__title">{details.title}</h2>
                <p className="organizer__channel">{details.channel}</p>
              </div>
              <StatusBadge active={details.active} />
            </div>
            <div className="organizer__preview-row">
              <span className="organizer__preview-label">
                <Eye size={16} className="organizer__preview-icon" aria-hidden="true" /> Очима учасника
              </span>
              <Toggle checked={false} onChange={() => go('participant')} label="Очима учасника" />
            </div>
          </div>

          <dl className="organizer__stats">
            <Card className="stat-card grain">
              <dt className="stat-card__label">
                <Users size={14} /> Загалом учасників
              </dt>
              <dd className="stat-card__value">{details.participantsCount.toLocaleString('en-US')}</dd>
              <dd className="stat-card__hint stat-card__hint--success">+{details.participantsToday} за добу</dd>
            </Card>
            <Card className="stat-card grain">
              <dt className="stat-card__label">
                <Ticket size={14} /> Видано квитків
              </dt>
              <dd className="stat-card__value">{details.ticketsIssued.toLocaleString('en-US')}</dd>
              <dd className="stat-card__hint">{details.referralTickets.toLocaleString('en-US')} реферальних</dd>
            </Card>
          </dl>

          <section>
            <SectionTitle>Дії</SectionTitle>
            <div className="organizer__actions">
              <div className="organizer__action-grid">
                <button type="button" onClick={() => setSheet('edit')} className="organizer__action">
                  <PencilLine size={16} className="organizer__action-icon" /> Редагувати текст поста
                </button>
                <button type="button" onClick={() => setSheet('date')} className="organizer__action">
                  <CalendarClock size={16} className="organizer__action-icon" /> Змінити дату
                </button>
              </div>
              <button type="button" onClick={() => setSheet('end')} className="organizer__end">
                <Flag size={16} /> Завершити достроково
              </button>
            </div>
          </section>

          <section>
            <SectionTitle>
              Учасники · {participants.length} з {details.participantsCount.toLocaleString('en-US')}
            </SectionTitle>
            <div className="organizer__search">
              <Search size={16} className="organizer__search-icon" aria-hidden="true" />
              <label htmlFor="p-search" className="sr-only">
                Пошук учасників
              </label>
              <input
                id="p-search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Пошук за ім'ям або @username"
                className="organizer__search-input"
              />
            </div>
            {participantsStatus === 'loading' || participantsStatus === 'idle' ? (
              <StateMessage loading />
            ) : (
              <ul className="organizer__participants">
                {list.map((participant) => {
                  const total = participant.base + participant.referrals
                  return (
                    <li key={participant.handle} className="organizer__participant">
                      <Avatar name={participant.name} />
                      <div className="organizer__participant-info">
                        <p className="organizer__participant-handle">{participant.handle}</p>
                        <p className="organizer__participant-tickets">
                          {participant.base} + {participant.referrals} реф. = {total} {pluralTickets(total)}
                        </p>
                      </div>
                      <span className="organizer__participant-refs">
                        <span className="sr-only">Запрошено: </span>👥 {participant.referrals}
                      </span>
                    </li>
                  )
                })}
                {list.length === 0 && <li className="organizer__empty">Нікого не знайдено</li>}
              </ul>
            )}
          </section>

          <Sheet open={sheet === 'edit'} onClose={closeSheet} title="Редагувати текст поста">
            <EditPostForm giveawayId={details.id} postText={details.postText} onDone={closeSheet} />
          </Sheet>

          <Sheet open={sheet === 'date'} onClose={closeSheet} title="Змінити дату завершення">
            <ChangeDateForm giveawayId={details.id} endsAt={details.endsAt} onDone={closeSheet} />
          </Sheet>

          <Sheet open={sheet === 'end'} onClose={closeSheet} title="Завершити достроково?">
            <div className="sheet-notice sheet-notice--warning">
              <AlertTriangle size={16} className="sheet-notice__icon" aria-hidden="true" />
              <span>
                Бот повторно перевірить підписки всіх учасників і визначить {details.prizes}{' '}
                переможців. Дію не можна скасувати.
              </span>
            </div>
            <div className="sheet-actions">
              <button type="button" onClick={closeSheet} className="sheet-actions__cancel">
                Скасувати
              </button>
              <button type="button" onClick={endEarly} disabled={ending} className="sheet-actions__confirm">
                {ending && <LoaderCircle size={16} className="spin" aria-hidden="true" />}
                Завершити
              </button>
            </div>
          </Sheet>
        </div>
      )}
    </div>
  )
}
