import { useEffect, useRef } from 'react'
import { TOAST_DURATION_MS } from '@base/constants/ui'
import { TWITCH_LINK_MESSAGES } from '@base/constants/giveaway'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useNotify } from '@base/core/hooks/useNotify'
import { useScreenNavigation } from '@base/core/hooks/useScreenNavigation'
import { hideToast, selectGiveaway } from '@base/core/slices/app/app.slice'
import { Toast } from '@base/uiKit/Toast/Toast'
import { HomeScreen } from './screens/HomeScreen'
import { CreateScreen } from './screens/CreateScreen'
import { PreviewScreen } from './screens/PreviewScreen'
import { ListScreen } from './screens/ListScreen'
import { OrganizerScreen } from './screens/OrganizerScreen'
import { ParticipantScreen } from './screens/ParticipantScreen'
import { ResultsScreen } from './screens/ResultsScreen'

export function GiveawayPage() {
  const dispatch = useAppDispatch()
  const go = useScreenNavigation()
  const notify = useNotify()
  const screen = useAppSelector((state) => state.app.screen)
  const toast = useAppSelector((state) => state.app.toast)
  const scrollRef = useRef<HTMLDivElement>(null)

  // Back from Twitch: reopen the giveaway's participant page and show the result
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const giveawayId = Number(params.get('giveaway'))
    const twitchResult = params.get('twitch')
    if (!giveawayId || !twitchResult) return

    dispatch(selectGiveaway(giveawayId))
    go('participant')
    const message = TWITCH_LINK_MESSAGES[twitchResult]
    if (message) notify(message, twitchResult === 'linked' ? 'success' : 'error')
    window.history.replaceState(null, '', window.location.pathname)
  }, [dispatch, go, notify])

  // Opened from a channel post ("Брати участь") or a referral link: go straight to that giveaway
  useEffect(() => {
    const startParam = window.Telegram?.WebApp.initDataUnsafe.start_param ?? ''
    const results = /^results_(\d+)$/.exec(startParam)
    if (results) {
      dispatch(selectGiveaway(Number(results[1])))
      go('results')
      return
    }
    const match = /^(?:join|ref)_(\d+)/.exec(startParam)
    if (!match) return
    dispatch(selectGiveaway(Number(match[1])))
    go('participant')
  }, [dispatch, go])

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: 0 })
  }, [screen])


  useEffect(() => {
    if (!toast) return
    const id = setTimeout(() => dispatch(hideToast(toast.key)), TOAST_DURATION_MS)
    return () => clearTimeout(id)
  }, [toast, dispatch])

  return (
    <div className="giveaway-app">
      <div className="giveaway-app__device">
        <div ref={scrollRef} className="giveaway-app__scroll no-scrollbar">
          <div key={screen} className="giveaway-app__screen">
            {screen === 'home' && <HomeScreen />}
            {screen === 'create' && <CreateScreen />}
            {screen === 'preview' && <PreviewScreen />}
            {screen === 'list' && <ListScreen />}
            {screen === 'organizer' && <OrganizerScreen />}
            {screen === 'participant' && <ParticipantScreen />}
            {screen === 'results' && <ResultsScreen />}
          </div>
        </div>
        <Toast message={toast?.message ?? null} tone={toast?.tone} />
      </div>
    </div>
  )
}
