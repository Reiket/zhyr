export const pad = (n: number): string => String(n).padStart(2, '0')

export function initials(name: string): string {
  return name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()
}

export function pluralTickets(n: number): string {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'квиток'
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'квитки'
  return 'квитків'
}

export function pluralPlaces(n: number): string {
  const m10 = n % 10
  const m100 = n % 100
  if (m10 === 1 && m100 !== 11) return 'призове місце'
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return 'призових місця'
  return 'призових місць'
}

export function formatEndLabel(endsAt: string): string {
  const date = new Date(endsAt)
  if (Number.isNaN(date.getTime())) return '—'
  return date.toLocaleString('uk-UA', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })
}

export function toLocalDateTimeInput(date: Date): string {
  const datePart = `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
  return `${datePart}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
