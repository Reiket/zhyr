import { useEffect, useState } from 'react'

export type CountdownParts = {
  remainingMs: number
  d: number
  h: number
  m: number
  s: number
}

export function useCountdown(endsAt: string): CountdownParts {
  const endAt = new Date(endsAt).getTime()
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])

  const remainingMs = Number.isNaN(endAt) ? 0 : Math.max(0, endAt - now)
  const totalSeconds = Math.floor(remainingMs / 1000)

  return {
    remainingMs,
    d: Math.floor(totalSeconds / 86400),
    h: Math.floor((totalSeconds % 86400) / 3600),
    m: Math.floor((totalSeconds % 3600) / 60),
    s: totalSeconds % 60,
  }
}
