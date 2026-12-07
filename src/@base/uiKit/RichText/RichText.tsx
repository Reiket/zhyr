import { Fragment } from 'react'

const INLINE_PATTERN = /(\*\*[^*]+\*\*|__[^_]+__|(?<!\w)_[^_]+_(?!\w)|\[[^\]]+\]\([^)]+\))/g

export function RichText({ text }: { text: string }) {
  const parts = text.split(INLINE_PATTERN)

  return (
    <>
      {parts.map((part, index) => {
        if (part.startsWith('**') && part.endsWith('**')) return <strong key={index}>{part.slice(2, -2)}</strong>
        if (part.startsWith('__') && part.endsWith('__')) return <u key={index}>{part.slice(2, -2)}</u>
        if (part.startsWith('_') && part.endsWith('_') && part.length > 2) return <em key={index}>{part.slice(1, -1)}</em>

        const link = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/)
        if (link) return <span key={index} className="rich-text__link">{link[1]}</span>

        return <Fragment key={index}>{part}</Fragment>
      })}
    </>
  )
}
