export const KIT_NAV = [
  ['colors', 'Кольори'],
  ['type', 'Типографіка'],
  ['buttons', 'Кнопки'],
  ['inputs', 'Поля'],
  ['controls', 'Контроли'],
  ['badges', 'Бейджі'],
  ['cards', 'Картки'],
] as const

export const KIT_SWATCHES = [
  { name: 'Background', token: '--background', value: '#09090b', light: false },
  { name: 'Card', token: '--card', value: '#121214', light: false },
  { name: 'Secondary', token: '--secondary', value: '#1c1c20', light: false },
  { name: 'Muted text', token: '--muted-foreground', value: '#8b8b94', light: false },
  { name: 'Foreground', token: '--foreground', value: '#f5f5f4', light: true },
  { name: 'Telegram', token: '--tg', value: '#3a9be8', light: false },
  { name: 'Success', token: '--success', value: '#34d399', light: true },
  { name: 'Danger', token: '--destructive', value: '#f87171', light: true },
] as const

export const KIT_TYPE_SCALE = [
  { label: 'Display / Unbounded 40', variant: 'display', text: 'Тільки для своїх' },
  { label: 'H1 / Unbounded 28', variant: 'h1', text: 'Розіграш 3 × Premium' },
  { label: 'H2 / Inter 20 semibold', variant: 'h2', text: 'Умови участі' },
  { label: 'Body / Inter 14', variant: 'body', text: 'Підпишіться на канал і запросіть друга, щоб отримати додатковий квиток.' },
  { label: 'Eyebrow / Inter 11 caps', variant: 'eyebrow', text: 'Закрита спільнота' },
  { label: 'Mono / 12', variant: 'mono', text: 'TG · 48 213 907' },
] as const
