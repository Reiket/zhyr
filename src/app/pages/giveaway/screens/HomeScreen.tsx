import { useEffect } from 'react'
import { ArrowUpRight, Plus, Ticket } from 'lucide-react'
import logoSlate from '@assets/images/logo-slate.png'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useScreenNavigation } from '@base/core/hooks/useScreenNavigation'
import { loadJoinedGiveaways, loadMyGiveaways } from '@base/core/slices/giveaways/giveaways.slice'
import { loadCurrentUser } from '@base/core/slices/user/user.slice'

function initialsOf(name: string): string {
  return name
    .split(' ')
    .map((part) => part[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

function UserChip() {
  const user = useAppSelector((state) => state.user.data)

  return (
    <div className="user-chip">
      <span className="user-chip__avatar">
        {user ? initialsOf(user.name) : ''}
        <span aria-hidden="true" className="user-chip__dot" />
      </span>
      <div className="user-chip__info">
        <span className="user-chip__name">{user?.handle ?? ''}</span>
        <span className="user-chip__meta">
          {user ? `Учасник #${String(user.memberNumber).padStart(4, '0')}` : ''}
        </span>
      </div>
    </div>
  )
}

function CreateTile({ onClick }: { onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="tile tile--create">
      <span aria-hidden="true" className="tile__sheen" />
      <div className="tile__top">
        <span className="tile__icon tile__icon--create">
          <Plus size={20} aria-hidden="true" />
        </span>
        <ArrowUpRight size={20} className="tile__arrow" aria-hidden="true" />
      </div>
      <div>
        <p className="tile__title tile__title--create">
          Створити
          <br />
          розіграш
        </p>
        <p className="tile__caption tile__caption--create">Новий конкурс за хвилину</p>
      </div>
    </button>
  )
}

function ActiveTile({ onClick, count }: { onClick: () => void; count: string }) {
  return (
    <button type="button" onClick={onClick} className="tile tile--active">
      <span aria-hidden="true" className="tile__edge" />
      <div className="tile__top">
        <span className="tile__icon tile__icon--active">
          <Ticket size={20} aria-hidden="true" />
        </span>
        <ArrowUpRight size={20} className="tile__arrow tile__arrow--muted" aria-hidden="true" />
      </div>
      <div>
        <p className="tile__count">{count}</p>
        <p className="tile__title tile__title--active">Активні розіграші</p>
        <p className="tile__status">
          <span className="tile__ping" aria-hidden="true">
            <span className="tile__ping-wave" />
            <span className="tile__ping-dot" />
          </span>
          Йдуть зараз
        </p>
      </div>
    </button>
  )
}

export function HomeScreen() {
  const dispatch = useAppDispatch()
  const go = useScreenNavigation()
  const { mine, joined } = useAppSelector((state) => state.giveaways)

  useEffect(() => {
    dispatch(loadCurrentUser())
    dispatch(loadMyGiveaways())
    dispatch(loadJoinedGiveaways())
  }, [dispatch])

  const listsReady = mine.status === 'succeeded' && joined.status === 'succeeded'
  const activeCount = [...mine.items, ...joined.items].filter((giveaway) => giveaway.active).length

  return (
    <div className="home">
      <div aria-hidden="true" className="home__glow" />

      <header className="home__header">
        <UserChip />
      </header>

      <section className="home__hero">
        <div className="home__logo">
          <img src={logoSlate} alt="Логотип ЖИРХАБНЯ" className="home__logo-image" />
        </div>

        <h1 className="home__title">
          <span className="home__title-text">ЖИРХАБНЯ</span>
        </h1>
        <p className="home__eyebrow">
          <span className="home__eyebrow-line" aria-hidden="true" />
          Пацанячі розіграші прямо тут
          <span className="home__eyebrow-line" aria-hidden="true" />
        </p>
        <p className="home__description">Платформа розроблена за підтримки сільсько ради с. Водички.</p>
        <p className="home__brand">
          <span>VODICHKI PROD. by</span>
          <span className="home__brand-accent">slatehub_</span>
        </p>
      </section>

      <nav aria-label="Основні дії" className="home__actions">
        <CreateTile onClick={() => go('create')} />
        <ActiveTile onClick={() => go('list')} count={listsReady ? String(activeCount) : '—'} />
      </nav>
    </div>
  )
}
