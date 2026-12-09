import { useEffect, useState, type ReactNode } from 'react'
import { ChevronRight, Clock, Plus, Ticket, Users } from 'lucide-react'
import type { ScreenId } from '@base/constants/giveaway.types'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useCountdown } from '@base/core/hooks/useCountdown'
import { useScreenNavigation } from '@base/core/hooks/useScreenNavigation'
import { loadJoinedGiveaways, loadMyGiveaways } from '@base/core/slices/giveaways/giveaways.slice'
import { selectGiveaway } from '@base/core/slices/app/app.slice'
import { pad, pluralTickets } from '@base/core/utils/format'
import { BrandMark } from '@base/uiKit/BrandMark/BrandMark'
import { Segmented } from '@base/uiKit/Segmented/Segmented'
import { StateMessage } from '@base/uiKit/StateMessage/StateMessage'
import { StatusBadge } from '@base/uiKit/StatusBadge/StatusBadge'
import { TopBar } from '@base/uiKit/TopBar/TopBar'

type ListTab = 'mine' | 'joined'

function CountdownBadge({ endsAt }: { endsAt: string }) {
  const { remainingMs, d, h, m } = useCountdown(endsAt)

  if (remainingMs <= 0) {
    return <span className="giveaway-card__ended">Підсумки оголошено</span>
  }

  return (
    <span className="countdown-chip">
      <Clock size={12} className="countdown-chip__icon" />
      {pad(d)}д {pad(h)}г {pad(m)}хв
    </span>
  )
}

type GiveawayCardProps = {
  title: string
  channel: string
  active: boolean
  endsAt: string
  meta: ReactNode
  onClick: () => void
}

function GiveawayCard({ title, channel, active, endsAt, meta, onClick }: GiveawayCardProps) {
  return (
    <li>
      <button type="button" onClick={onClick} className="giveaway-card">
        <div className="giveaway-card__header">
          <BrandMark size={44} />
          <div className="giveaway-card__info">
            <p className="giveaway-card__title">{title}</p>
            <p className="giveaway-card__channel">{channel}</p>
          </div>
          <StatusBadge active={active} />
        </div>
        <div className="giveaway-card__footer">
          <CountdownBadge endsAt={endsAt} />
          <span className="giveaway-card__meta">
            {meta}
            <ChevronRight size={16} />
          </span>
        </div>
      </button>
    </li>
  )
}

export function ListScreen() {
  const dispatch = useAppDispatch()
  const go = useScreenNavigation()
  const { mine, joined } = useAppSelector((state) => state.giveaways)
  const [tab, setTab] = useState<ListTab>('mine')

  useEffect(() => {
    dispatch(loadMyGiveaways())
    dispatch(loadJoinedGiveaways())
  }, [dispatch])

  const openGiveaway = (id: number, screen: ScreenId) => {
    dispatch(selectGiveaway(id))
    go(screen)
  }

  const current = tab === 'mine' ? mine : joined

  return (
    <div className="list">
      <TopBar
        title="Активні розіграші"
        onBack={() => go('home')}
        right={
          <button
            type="button"
            onClick={() => go('create')}
            aria-label="Створити розіграш"
            className="top-bar__action"
          >
            <Plus size={20} />
          </button>
        }
      />
      <div className="list__body">
        <Segmented<ListTab>
          value={tab}
          onChange={setTab}
          options={[
            { value: 'mine', label: 'Мої розіграші' },
            { value: 'joined', label: 'Беру участь' },
          ]}
        />

        {current.status === 'failed' && <StateMessage>Не вдалося завантажити розіграші</StateMessage>}
        {(current.status === 'idle' || current.status === 'loading') && <StateMessage loading />}

        {current.status === 'succeeded' &&
          (current.items.length === 0 ? (
            <div className="list__empty">
              <StateMessage>
                {tab === 'mine'
                  ? 'У вас ще немає створених розіграшів'
                  : 'Ви ще не берете участь у жодному розіграші'}
              </StateMessage>
              {tab === 'mine' && (
                <button type="button" onClick={() => go('create')} className="list__empty-action">
                  Створити розіграш
                </button>
              )}
            </div>
          ) : (
            <ul className="list__items" key={tab}>
              {tab === 'mine'
                ? mine.items.map((giveaway) => (
                    <GiveawayCard
                      key={giveaway.id}
                      title={giveaway.title}
                      channel={giveaway.channel}
                      active={giveaway.active}
                      endsAt={giveaway.endsAt}
                      onClick={() => openGiveaway(giveaway.id, giveaway.active ? 'organizer' : 'results')}
                      meta={
                        <>
                          <Users size={14} /> {giveaway.participants.toLocaleString('uk-UA')}
                        </>
                      }
                    />
                  ))
                : joined.items.map((giveaway) => (
                    <GiveawayCard
                      key={giveaway.id}
                      title={giveaway.title}
                      channel={giveaway.channel}
                      active={giveaway.active}
                      endsAt={giveaway.endsAt}
                      onClick={() => openGiveaway(giveaway.id, giveaway.active ? 'participant' : 'results')}
                      meta={
                        <span className="giveaway-card__tickets">
                          <Ticket size={14} /> {giveaway.tickets} {pluralTickets(giveaway.tickets)}
                        </span>
                      }
                    />
                  ))}
            </ul>
          ))}
      </div>
    </div>
  )
}
