import { useEffect } from 'react'
import { Bot, ShieldCheck, Ticket } from 'lucide-react'
import { medalFor } from '@base/constants/giveaway'
import type { Winner } from '@base/constants/giveaway.types'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useScreenNavigation } from '@base/core/hooks/useScreenNavigation'
import { loadGiveawayDetails, loadWinners } from '@base/core/slices/activeGiveaway/activeGiveaway.slice'
import { pluralTickets } from '@base/core/utils/format'
import { Avatar } from '@base/uiKit/Avatar/Avatar'
import { Card } from '@base/uiKit/Card/Card'
import { SectionTitle } from '@base/uiKit/SectionTitle/SectionTitle'
import { StateMessage } from '@base/uiKit/StateMessage/StateMessage'
import { StatusBadge } from '@base/uiKit/StatusBadge/StatusBadge'
import { TopBar } from '@base/uiKit/TopBar/TopBar'

// Podium order: second place on the left, first in the middle, third on the right.
const PODIUM_PLACES: Winner['place'][] = [2, 1, 3]

export function ResultsScreen() {
  const dispatch = useAppDispatch()
  const go = useScreenNavigation()
  const activeId = useAppSelector((state) => state.app.activeGiveawayId)
  const { details, detailsStatus, winners, winnersStatus } = useAppSelector((state) => state.activeGiveaway)

  useEffect(() => {
    dispatch(loadGiveawayDetails(activeId))
    dispatch(loadWinners(activeId))
  }, [dispatch, activeId])

  const podium = PODIUM_PLACES.map((place) => winners.find((winner) => winner.place === place)).filter(
    (winner): winner is Winner => winner !== undefined,
  )
  const ready = details !== null && winnersStatus === 'succeeded'

  return (
    <div className="results">
      <TopBar title="Результати" onBack={() => go('list')} />

      {!ready && (
        <StateMessage loading={detailsStatus !== 'failed' && winnersStatus !== 'failed'}>
          {detailsStatus === 'failed' || winnersStatus === 'failed' ? 'Не вдалося завантажити результати' : undefined}
        </StateMessage>
      )}

      {ready && (
        <div className="results__body">
          <div className="stack">
            <div className="results__header">
              <div>
                <h2 className="results__title">{details.title}</h2>
                <p className="results__meta">
                  {details.channel} · {details.participantsCount.toLocaleString('uk-UA')} учасників
                </p>
              </div>
              <StatusBadge active={false} />
            </div>
            <div className="results__verified">
              <ShieldCheck size={16} className="results__verified-icon" />
              <span>Повторну перевірку підписок Telegram і Twitch у реальному часі пройдено для всіх переможців.</span>
            </div>
          </div>

          <section aria-label="П’єдестал" className="podium grain glow">
            {podium.map((winner) => (
              <div key={winner.place} className="podium__slot">
                <span className="podium__medal" aria-hidden="true">
                  {medalFor(winner.place)}
                </span>
                <Avatar
                  name={winner.name}
                  className={winner.place === 1 ? 'podium__avatar podium__avatar--first' : 'podium__avatar'}
                />
                <p className="podium__handle">{winner.handle}</p>
                <div className={`podium__step podium__step--${winner.place}`}>{winner.place}</div>
              </div>
            ))}
          </section>

          <section>
            <SectionTitle>Переможці</SectionTitle>
            <ol className="results__winners">
              {winners.map((winner) => (
                <li key={winner.place}>
                  <Card className="winner-card">
                    <span className="winner-card__place">
                      {medalFor(winner.place)} {winner.place} місце
                    </span>
                    <Avatar name={winner.name} />
                    <div className="winner-card__info">
                      <p className="winner-card__handle">{winner.handle}</p>
                      <p className="winner-card__name">{winner.name}</p>
                    </div>
                    <span className="winner-card__tickets">
                      <Ticket size={14} className="winner-card__tickets-icon" /> {winner.tickets}{' '}
                      {pluralTickets(winner.tickets)}
                    </span>
                  </Card>
                </li>
              ))}
            </ol>
          </section>

          <div className="results__notice">
            <Bot size={20} className="results__notice-icon" />
            <p>
              Результати надіслано організатору в особисті повідомлення бота. Кнопку під постом у каналі оновлено на{' '}
              <span className="results__notice-strong">«Переглянути результати»</span>.
            </p>
          </div>

          <button type="button" onClick={() => go('home')} className="results__home">
            На головну
          </button>
        </div>
      )}
    </div>
  )
}
