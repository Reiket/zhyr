const MARKUP = /\*\*([^*]+)\*\*|__([^_]+)__|(?<!\w)_([^_]+)_(?!\w)|\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g

export function escapeHtml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
}

// Turns the editor's markup into Telegram HTML. The patterns match the app's post preview
export function toTelegramHtml(text: string): string {
  return escapeHtml(text).replace(
    MARKUP,
    (_match, bold?: string, underline?: string, italic?: string, label?: string, url?: string) => {
      if (bold !== undefined) return `<b>${bold}</b>`
      if (underline !== undefined) return `<u>${underline}</u>`
      if (italic !== undefined) return `<i>${italic}</i>`
      return `<a href="${url?.replace(/"/g, '&quot;')}">${label}</a>`
    },
  )
}
