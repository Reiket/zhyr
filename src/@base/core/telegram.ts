type TelegramWebApp = {
  initData: string
  initDataUnsafe: { start_param?: string }
  ready: () => void
  expand: () => void
  openLink: (url: string) => void
  openTelegramLink: (url: string) => void
}

declare global {
  interface Window {
    Telegram?: { WebApp: TelegramWebApp }
  }
}

// Telegram Mini App bootstrap; no-op when the page is opened outside Telegram
export function initTelegramApp() {
  const webApp = window.Telegram?.WebApp
  webApp?.ready()
  webApp?.expand()
}

// Shares a link without leaving the app: Telegram's share sheet, then the device's share sheet, then the clipboard
export async function shareLink(url: string, text: string): Promise<'telegram' | 'native' | 'copied' | 'cancelled'> {
  const webApp = window.Telegram?.WebApp
  if (webApp) {
    webApp.openTelegramLink(`https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(text)}`)
    return 'telegram'
  }

  if (navigator.share) {
    try {
      await navigator.share({ url, text })
      return 'native'
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return 'cancelled'
    }
  }

  await navigator.clipboard.writeText(url)
  return 'copied'
}

// Opens a link inside Telegram when possible, otherwise in a new tab
export function openExternalLink(url: string) {
  const webApp = window.Telegram?.WebApp
  if (webApp) {
    webApp.openLink(url)
  } else {
    window.open(url, '_blank', 'noopener')
  }
}
