import { useState, type ReactNode } from 'react'

type ImageWithFallbackProps = {
  src: string | null
  alt: string
  className?: string
  // Shown when there is no image, or when it fails to load
  fallback: ReactNode
}

// A missing or broken image shows the fallback instead of a broken-image icon
export function ImageWithFallback({ src, alt, className, fallback }: ImageWithFallbackProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)

  if (!src || src === failedSrc) {
    return (
      <div className={`image-fallback ${className ?? ''}`.trim()} role="img" aria-label={alt || undefined}>
        {fallback}
      </div>
    )
  }

  return <img src={src} alt={alt} className={className} onError={() => setFailedSrc(src)} />
}
