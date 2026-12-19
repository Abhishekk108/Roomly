export type ApiErrorDetail = {
  message: string
  status: number
}

export class ApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const API_BASE_URL = (
  import.meta.env.VITE_API_URL ||
  import.meta.env.VITE_API_BASE_URL ||
  'http://localhost:8000'
).replace(/\/$/, '')

export const AUTH_TOKEN_KEY = 'roomly.auth.token'

export function getAuthToken(): string | null {
  return localStorage.getItem(AUTH_TOKEN_KEY)
}

export function clearAuthSession(): void {
  localStorage.removeItem(AUTH_TOKEN_KEY)
}

function getErrorMessage(payload: unknown, status: number): string {
  if (
    typeof payload === 'object' &&
    payload !== null &&
    'detail' in payload
  ) {
    const detail = (payload as { detail?: unknown }).detail

    if (typeof detail === 'string') return detail
    if (Array.isArray(detail)) {
      const messages = detail
        .map((item) =>
          typeof item === 'object' &&
          item !== null &&
          'msg' in item &&
          typeof item.msg === 'string'
            ? item.msg
            : null,
        )
        .filter((message): message is string => Boolean(message))
      if (messages.length) return messages.join('. ')
    }
  }

  if (status === 401) return 'Incorrect email or password'
  if (status === 409) return 'An account with that email already exists'
  if (status >= 500) return 'The server is unavailable. Please try again.'
  return 'Something went wrong. Please try again.'
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  handleUnauthorized?: boolean
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const { method = 'GET', body, handleUnauthorized = true } = options
  const token = getAuthToken()
  const headers = new Headers({ Accept: 'application/json' })

  if (body !== undefined) headers.set('Content-Type', 'application/json')
  if (token) headers.set('Authorization', `Bearer ${token}`)

  let response: Response
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError(
      'Unable to reach the server. Check your connection and try again.',
      0,
    )
  }

  let payload: unknown = null
  const responseText = await response.text()
  if (responseText) {
    try {
      payload = JSON.parse(responseText)
    } catch {
      payload = null
    }
  }

  if (!response.ok) {
    if (response.status === 401 && handleUnauthorized) {
      clearAuthSession()
      window.dispatchEvent(new CustomEvent('roomly:unauthorized'))
    }
    throw new ApiError(getErrorMessage(payload, response.status), response.status)
  }

  return payload as T
}
