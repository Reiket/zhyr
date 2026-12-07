import { useEffect, useState } from 'react'
import { Eye, ImageOff, LoaderCircle, Megaphone, Pencil, Send } from 'lucide-react'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useNotify } from '@base/core/hooks/useNotify'
import { useScreenNavigation } from '@base/core/hooks/useScreenNavigation'
import { fetchChannelInfo } from '@base/services/giveaway.service'
import { failureText } from '@base/services/http'
import type { ChannelInfo } from '@base/constants/giveaway.types'
import { selectGiveaway } from '@base/core/slices/app/app.slice'
import { publishDraft } from '@base/core/slices/draft/draft.slice'
import { formatEndLabel, pluralPlaces } from '@base/core/utils/format'
import { useObjectUrl } from '@base/core/hooks/useObjectUrl'
import { ImageWithFallback } from '@base/uiKit/ImageWithFallback/ImageWithFallback'
import { RichText } from '@base/uiKit/RichText/RichText'
import { TopBar } from '@base/uiKit/TopBar/TopBar'
import { TwitchIcon } from '@base/uiKit/TwitchIcon/TwitchIcon'

export function PreviewScreen() {
  const dispatch = useAppDispatch()
  const go = useScreenNavigation()
  const notify = useNotify()
  const draft = useAppSelector((state) => state.draft.draft)
  const image = useAppSelector((state) => state.draft.image)
  const publishStatus = useAppSelector((state) => state.draft.publishStatus)
  const publishing = publishStatus === 'loading'
  const [channelInfo, setChannelInfo] = useState<ChannelInfo | null>(null)

  useEffect(() => {
    let active = true
    fetchChannelInfo(draft.channel)
      .then((info) => {
        if (active) setChannelInfo(info)
      })
      .catch(() => {
        if (active) setChannelInfo(null)
      })
    return () => {
      active = false
    }
  }, [draft.channel])

  const imageUrl = useObjectUrl(image)

  const post = () => {
    dispatch(publishDraft({ draft, image }))
      .unwrap()
      .then(({ id }) => {
        dispatch(selectGiveaway(id))
        notify(`Пост опубліковано в ${draft.channel}`, 'success')
        go('organizer')
      })
      .catch((error) => notify(failureText('Не вдалося опублікувати пост', error), 'error'))
  }

  return (
    <div className="preview">
      <TopBar title="Прев'ю поста" onBack={() => go('create')} />

      <div className="preview__canvas">
        <div className="preview__channel">
          <ImageWithFallback
            src={channelInfo?.photo ?? null}
            alt=""
            className="preview__avatar"
            fallback={<Megaphone size={18} aria-hidden="true" />}
          />
          <div className="preview__channel-info">
            <p className="preview__channel-name">{channelInfo?.title ?? ''}</p>
            <p className="preview__channel-subs">
              {channelInfo ? `${channelInfo.subscribers.toLocaleString('uk-UA')} підписників` : ''}
            </p>
          </div>
          <span className="preview__channel-handle">{draft.channel}</span>
        </div>

        <p className="preview__date">Сьогодні</p>

        <article className="post">
          {imageUrl && (
            <ImageWithFallback
              src={imageUrl}
              alt=""
              className="post__image"
              fallback={<ImageOff size={28} aria-hidden="true" />}
            />
          )}
          <div className="post__body">
            <p className="post__title">🎁 {draft.title}</p>
            <div className="post__text">
              <RichText text={draft.text} />
            </div>
            <ul className="post__conditions">
              <li className="post__condition">
                <Send size={14} className="post__icon post__icon--tg" /> Підписка на {draft.channel}
              </li>
              {draft.twitchEnabled && (
                <li className="post__condition">
                  <TwitchIcon size={14} className="post__icon post__icon--twitch" /> Twitch: {draft.twitchChannel}
                </li>
              )}
              {draft.socials.map((social) => (
                <li key={social.id}>🔗 {social.platform}</li>
              ))}
            </ul>
            <p className="post__prizes">
              🏆 {draft.prizes} {pluralPlaces(draft.prizes)} · ⏳ до {formatEndLabel(draft.endsAt)}
            </p>
            <div className="post__meta">
              <span className="post__views">
                <Eye size={12} /> 4,7K
              </span>
              <span>14:32</span>
            </div>
          </div>
        </article>

        {/* Preview only: the real button opens the giveaway after publishing */}
        <button
          type="button"
          disabled
          title="Після публікації кнопка відкриє розіграш"
          className="preview__join"
        >
          Брати участь
        </button>
      </div>

      <div className="preview__footer">
        <button type="button" onClick={() => go('create')} className="preview__edit">
          <Pencil size={16} /> Редагувати
        </button>
        <button type="button" onClick={post} disabled={publishing} className="preview__publish">
          {publishing ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Send size={16} />}
          Запостити
        </button>
      </div>
    </div>
  )
}
