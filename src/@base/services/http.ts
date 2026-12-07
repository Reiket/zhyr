import { API_BASE_URL } from '@base/constants/api'

export class ApiError extends Error {
  readonly status: number
  // Stable error code from the backend, e.g. "twitch_relink". Undefined when the backend sent none
  readonly code: string | undefined

  constructor(status: number, message: string, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

// Returns the backend's error code for a failed request, or "unknown"
export function errorCode(error: unknown): string {
  return error instanceof ApiError && error.code ? error.code : 'unknown'
}

// Adds the server's reason to a failure message, so users and logs see what went wrong
export function failureText(prefix: string, error: unknown): string {
  const reason = (error as { message?: unknown } | null)?.message
  return typeof reason === 'string' && reason !== '' ? `${prefix}: ${reason}` : prefix
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH'
  // A Blob is sent as the raw request body, with its own content type (used for images)
  body?: unknown
}

function contentHeaders(body: unknown): Record<string, string> {
  if (body instanceof Blob) return { 'Content-Type': body.type }
  if (body === undefined) return {}
  return { 'Content-Type': 'application/json' }
}

export async function request<T>(path: string, { method = 'GET', body }: RequestOptions = {}): Promise<T> {
  const initData = window.Telegram?.WebApp.initData

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: {
      Accept: 'application/json',
      ...contentHeaders(body),
      ...(initData ? { Authorization: `tma ${initData}` } : {}),
    },
    body: body instanceof Blob ? body : body === undefined ? undefined : JSON.stringify(body),
  })

  if (!response.ok) {
    const errorBody = (await response.json().catch(() => null)) as { code?: string; reason?: string; message?: string } | null
    // Prefer the server's reason, so a failed save says what went wrong
    const message = errorBody?.reason ?? errorBody?.message ?? `Запит не виконано (${response.status})`
    throw new ApiError(response.status, message, errorBody?.code)
  }

  // 204 responses have no body
  if (response.status === 204) return undefined as T
  return (await response.json()) as T
}
