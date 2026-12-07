import { useRef, type ChangeEvent } from 'react'
import { Bold, ImageOff, ImagePlus, Italic, Link2, Smile, Underline, X, type LucideIcon } from 'lucide-react'
import type { UseFormReturn } from 'react-hook-form'
import { POST_TEXT_MAX_LENGTH } from '@base/constants/giveaway'
import type { DraftFormValues } from '@base/constants/validation'
import { useAppDispatch, useAppSelector } from '@base/core/hooks/useAppStore'
import { useNotify } from '@base/core/hooks/useNotify'
import { useObjectUrl } from '@base/core/hooks/useObjectUrl'
import { imageSelected } from '@base/core/slices/draft/draft.slice'
import { Card } from '@base/uiKit/Card/Card'
import { ImageWithFallback } from '@base/uiKit/ImageWithFallback/ImageWithFallback'
import { FieldErrorText } from '@base/uiKit/FieldErrorText/FieldErrorText'
import { SectionTitle } from '@base/uiKit/SectionTitle/SectionTitle'

type ToolbarAction = {
  icon: LucideIcon
  label: string
  before: string
  after: string
}

const TOOLBAR_ACTIONS: ToolbarAction[] = [
  { icon: Bold, label: 'Жирний', before: '**', after: '**' },
  { icon: Italic, label: 'Курсив', before: '_', after: '_' },
  { icon: Underline, label: 'Підкреслений', before: '__', after: '__' },
  { icon: Link2, label: 'Посилання', before: '[', after: '](https://)' },
  { icon: Smile, label: 'Емодзі', before: '🎁 ', after: '' },
]

const IMAGE_TYPES = ['image/png', 'image/jpeg']
const MAX_IMAGE_BYTES = 5 * 1024 * 1024

export function PostBuilderSection({ form }: { form: UseFormReturn<DraftFormValues> }) {
  const dispatch = useAppDispatch()
  const notify = useNotify()
  const image = useAppSelector((state) => state.draft.image)
  const { errors } = form.formState
  const text = form.watch('text')
  const textRegistration = form.register('text')
  const textRef = useRef<HTMLTextAreaElement | null>(null)
  const fileInput = useRef<HTMLInputElement | null>(null)

  const imageUrl = useObjectUrl(image)

  const wrap = (before: string, after = before) => {
    const element = textRef.current
    if (!element) return
    const { selectionStart: start, selectionEnd: end, value } = element
    const next = value.slice(0, start) + before + value.slice(start, end) + after + value.slice(end)
    form.setValue('text', next, { shouldDirty: true })
    requestAnimationFrame(() => {
      element.focus()
      element.setSelectionRange(start + before.length, end + before.length)
    })
  }

  const pickImage = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    // Clear the input so picking the same file again still fires a change
    event.target.value = ''
    if (!file) return
    if (!IMAGE_TYPES.includes(file.type)) {
      notify('Оберіть зображення у форматі PNG або JPG', 'error')
      return
    }
    if (file.size > MAX_IMAGE_BYTES) {
      notify('Зображення має бути до 5 МБ', 'error')
      return
    }
    dispatch(imageSelected(file))
    form.setValue('hasImage', true, { shouldDirty: true })
  }

  const removeImage = () => {
    dispatch(imageSelected(null))
    form.setValue('hasImage', false, { shouldDirty: true })
  }

  return (
    <section>
      <SectionTitle>Конструктор поста</SectionTitle>
      <Card className="post-builder">
        <div className="post-builder__toolbar" role="toolbar" aria-label="Форматування">
          {TOOLBAR_ACTIONS.map(({ icon: Icon, label, before, after }) => (
            <button
              key={label}
              type="button"
              onClick={() => wrap(before, after)}
              aria-label={label}
              className="post-builder__tool"
            >
              <Icon size={16} />
            </button>
          ))}
          <span className="post-builder__counter">
            {text.length}/{POST_TEXT_MAX_LENGTH}
          </span>
        </div>
        <label htmlFor="post-text" className="sr-only">
          Текст поста
        </label>
        <textarea
          id="post-text"
          rows={7}
          placeholder="Опишіть розіграш: умови участі, призи та коли підбиваємо підсумки"
          maxLength={POST_TEXT_MAX_LENGTH}
          aria-invalid={errors.text ? true : undefined}
          className="post-builder__textarea"
          {...textRegistration}
          ref={(element) => {
            textRef.current = element
            textRegistration.ref(element)
          }}
        />
        <FieldErrorText message={errors.text?.message} />
        <div className="post-builder__media">
          {image && imageUrl ? (
            <div className="post-builder__banner">
              <ImageWithFallback
                src={imageUrl}
                alt=""
                className="post__image"
                fallback={<ImageOff size={28} aria-hidden="true" />}
              />
              <button
                type="button"
                onClick={removeImage}
                aria-label="Видалити зображення"
                className="post-builder__remove-image"
              >
                <X size={16} />
              </button>
              <span className="post-builder__file">
                {image.name} · {(image.size / 1024 / 1024).toFixed(1)} МБ
              </span>
            </div>
          ) : (
            <button type="button" onClick={() => fileInput.current?.click()} className="post-builder__upload">
              <ImagePlus size={24} className="post-builder__upload-icon" />
              <span className="post-builder__upload-title">Завантажити зображення</span>
              <span className="post-builder__upload-hint">PNG або JPG до 5 МБ · рекомендовано 16:9</span>
            </button>
          )}
          <input
            ref={fileInput}
            type="file"
            accept={IMAGE_TYPES.join(',')}
            onChange={pickImage}
            className="sr-only"
            tabIndex={-1}
          />
        </div>
      </Card>
    </section>
  )
}
