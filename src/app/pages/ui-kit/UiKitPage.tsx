import { useState } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, AtSign, Bell, Gift, Minus, Plus, Send, Trash2, Trophy } from 'lucide-react'
import { PAGE_URLS } from '@app/constants/page-urls'
import { KIT_NAV, KIT_SWATCHES, KIT_TYPE_SCALE } from '@base/constants/ui-kit'
import { Avatar } from '@base/uiKit/Avatar/Avatar'
import { BrandMark } from '@base/uiKit/BrandMark/BrandMark'
import { Button } from '@base/uiKit/Button/Button'
import { MemberPass } from '@base/uiKit/MemberPass/MemberPass'
import { Segmented } from '@base/uiKit/Segmented/Segmented'
import { StatusBadge } from '@base/uiKit/StatusBadge/StatusBadge'
import { TextField } from '@base/uiKit/TextField/TextField'
import { Toggle } from '@base/uiKit/Toggle/Toggle'
import { TwitchIcon } from '@base/uiKit/TwitchIcon/TwitchIcon'
import { KitSection, Specimen, Swatch } from './KitPrimitives'

export function UiKitPage() {
  const [toggle, setToggle] = useState(true)
  const [seg, setSeg] = useState<'all' | 'mine' | 'done'>('all')
  const [count, setCount] = useState(3)
  const [loading, setLoading] = useState(false)

  const startLoading = () => {
    setLoading(true)
    setTimeout(() => setLoading(false), 1500)
  }

  return (
    <div className="kit">
      <header className="kit__header">
        <div className="kit__header-inner">
          <Link to={PAGE_URLS.LAYOUT} className="kit__back">
            <ArrowLeft size={16} aria-hidden="true" />
            До застосунку
          </Link>
          <span className="kit__divider" aria-hidden="true" />
          <span className="kit__brand">ЖИРХАБНЯ</span>
          <span className="kit__version">UI KIT v0.1</span>
          <nav aria-label="Розділи" className="kit__nav">
            {KIT_NAV.map(([id, label]) => (
              <a key={id} href={`#${id}`} className="kit__nav-link">
                {label}
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="kit__main">
        <div className="kit__hero grain">
          <BrandMark size={96} className="brand-mark--xl" />
          <div>
            <h1 className="kit__hero-title">
              Дизайн-система <span className="text-shine shimmer">Slate</span>
            </h1>
            <p className="kit__hero-text">
              Монохромна база, м&apos;яке біле світіння з логотипу та один функціональний акцент — Telegram-блакитний.
              Усі компоненти нижче живі та використовуються в застосунку.
            </p>
          </div>
        </div>

        <KitSection
          id="colors"
          index="01"
          title="Кольори"
          description="Графітові поверхні з трьома рівнями глибини. Акценти — лише для статусів і дій Telegram."
        >
          <div className="kit__swatches">
            {KIT_SWATCHES.map((swatch) => (
              <Swatch key={swatch.token} {...swatch} />
            ))}
          </div>
        </KitSection>

        <KitSection
          id="type"
          index="02"
          title="Типографіка"
          description="Unbounded — для заголовків та бренду. Inter — для інтерфейсу й тексту."
        >
          <div className="kit__type-list">
            {KIT_TYPE_SCALE.map((item) => (
              <div key={item.label} className="kit__type-row">
                <span className="kit__type-label">{item.label}</span>
                <p className={`kit-type kit-type--${item.variant}`}>{item.text}</p>
              </div>
            ))}
          </div>
        </KitSection>

        <KitSection
          id="buttons"
          index="03"
          title="Кнопки"
          description="Основна дія — біла зі світінням. Одна на екран. Решта — secondary або ghost."
        >
          <div className="kit__grid kit__grid--two">
            <Specimen label="variant: primary · secondary · ghost · telegram · danger">
              <Button>
                <Plus aria-hidden="true" /> Створити
              </Button>
              <Button variant="secondary">Скасувати</Button>
              <Button variant="ghost">Пропустити</Button>
              <Button variant="telegram">
                <Send aria-hidden="true" /> Опублікувати
              </Button>
              <Button variant="danger">
                <Trash2 aria-hidden="true" /> Видалити
              </Button>
            </Specimen>
            <Specimen label="size: sm · md · lg · icon">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
              <Button size="icon" variant="secondary" aria-label="Сповіщення">
                <Bell />
              </Button>
            </Specimen>
            <Specimen label="state: loading · disabled" className="specimen--wide">
              <Button loading={loading} onClick={startLoading}>
                {loading ? 'Публікуємо…' : 'Натисни мене'}
              </Button>
              <Button disabled>Недоступно</Button>
              <Button size="lg" className="kit__wide-button">
                Перейти до прев&apos;ю <ArrowRight aria-hidden="true" />
              </Button>
            </Specimen>
          </div>
        </KitSection>

        <KitSection
          id="inputs"
          index="04"
          title="Поля"
          description="Висота 48px, ненав'язливий фокус-ореол. Помилка — лише колір рамки й підказка."
        >
          <div className="kit__fields">
            <TextField label="Назва розіграшу" placeholder="Розіграш 3 × Premium" hint="До 60 символів" />
            <TextField label="Telegram-канал" placeholder="slatehub" icon={<AtSign />} defaultValue="slatehub" />
            <TextField label="Посилання" defaultValue="slate.gg" error="Вкажіть повну адресу з https://" />
            <div className="kit__textarea-field">
              <label htmlFor="kit-textarea" className="field__label">
                Опис
              </label>
              <textarea id="kit-textarea" rows={3} placeholder="Розкажіть про приз…" className="input kit-textarea" />
            </div>
          </div>
        </KitSection>

        <KitSection
          id="controls"
          index="05"
          title="Контроли"
          description="Перемикачі, сегменти та степер для налаштувань розіграшу."
        >
          <div className="kit__grid kit__grid--three">
            <Specimen label="Toggle">
              <Toggle checked={toggle} onChange={setToggle} label="Реферальна програма" />
              <Toggle checked={false} label="Вимкнено" />
              <Toggle checked label="Twitch" tone="twitch" />
            </Specimen>
            <Specimen label="Segmented">
              <div className="kit__segmented">
                <Segmented<'all' | 'mine' | 'done'>
                  value={seg}
                  onChange={setSeg}
                  options={[
                    { value: 'all', label: 'Усі' },
                    { value: 'mine', label: 'Мої' },
                    { value: 'done', label: 'Завершені' },
                  ]}
                />
              </div>
            </Specimen>
            <Specimen label="Stepper">
              <div className="stepper">
                <Button size="sm" variant="ghost" aria-label="Менше" onClick={() => setCount((c) => Math.max(1, c - 1))}>
                  <Minus />
                </Button>
                <span className="stepper__value kit__stepper-value" aria-live="polite">
                  {count}
                </span>
                <Button size="sm" variant="ghost" aria-label="Більше" onClick={() => setCount((c) => Math.min(50, c + 1))}>
                  <Plus />
                </Button>
              </div>
            </Specimen>
          </div>
        </KitSection>

        <KitSection id="badges" index="06" title="Бейджі та аватари" description="Статуси розіграшів, платформи й учасники.">
          <div className="kit__grid kit__grid--two">
            <Specimen label="StatusBadge · Chip">
              <StatusBadge active />
              <StatusBadge active={false} />
              <span className="chip chip--tg">
                <Send size={12} aria-hidden="true" /> Telegram
              </span>
              <span className="chip chip--twitch">
                <TwitchIcon size={12} /> Twitch
              </span>
              <span className="chip">+1 квиток</span>
            </Specimen>
            <Specimen label="Avatar · stack">
              {['Остап Дев', 'Марта К', 'Іван', 'Софія Л'].map((name) => (
                <Avatar key={name} name={name} className="avatar--md" />
              ))}
              <div className="kit__stack">
                {['Андрій', 'Оля Б', 'Тарас', 'Ніна'].map((name) => (
                  <Avatar key={name} name={name} className="avatar--xs kit__stack-avatar" />
                ))}
                <span className="kit__stack-more">+128</span>
              </div>
            </Specimen>
          </div>
        </KitSection>

        <KitSection
          id="cards"
          index="07"
          title="Картки"
          description="Пропуск учасника, рядок розіграшу та сповіщення."
        >
          <div className="kit__grid kit__grid--three">
            <Specimen label="MemberPass">
              <div className="kit__full">
                <MemberPass />
              </div>
            </Specimen>
            <Specimen label="Giveaway row">
              <div className="kit__giveaway-row">
                <span className="kit__giveaway-icon">
                  <Gift size={20} aria-hidden="true" />
                </span>
                <div className="kit__giveaway-info">
                  <p className="kit__giveaway-title">3 × Telegram Premium</p>
                  <p className="kit__giveaway-meta">842 учасники · ще 2 дні</p>
                </div>
                <StatusBadge active />
              </div>
            </Specimen>
            <Specimen label="Toast">
              <div className="kit__toast">
                <Trophy size={16} className="kit__toast-icon" aria-hidden="true" />
                Переможців обрано чесно
              </div>
            </Specimen>
          </div>
        </KitSection>

        <footer className="kit__footer">Slate · приватна платформа спільноти</footer>
      </main>
    </div>
  )
}
