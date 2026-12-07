// Keeps exactly one leading @ and drops spaces the user types, so the name is always "@username"
export function normalizeChannel(value: string): string {
  const name = value.replace(/[@\s]/g, '')
  return name === '' ? '' : `@${name}`
}
