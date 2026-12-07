export function TwitchIcon({ size = 16, className }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M4.3 2 3 5.4v13.8h4.7V22h2.7l2.7-2.8h3.8L22 14V2H4.3Zm15.9 11.1-2.9 2.9h-4.7l-2.5 2.5V16H6.2V3.8h14v9.3Zm-2.9-6v5.1h-1.8V7.1h1.8Zm-4.9 0v5.1h-1.8V7.1h1.8Z" />
    </svg>
  )
}
