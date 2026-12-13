import type { ApiErrorResponse } from '../types/api.ts'
import { endAuthSession, readAuthSession } from '../stores/authSession.ts'

type ApiRequestInit = RequestInit & { auth?: false }

export class ApiRequestError extends Error {
  readonly status: number
  readonly code: string
  readonly retryAfter: string | null
  readonly payload: ApiErrorResponse | null

  constructor(
    status: number,
    code: string,
    message: string,
    retryAfter: string | null = null,
    payload: ApiErrorResponse | null = null,
  ) {
    super(message)
    this.name = 'ApiRequestError'
    this.status = status
    this.code = code
    this.retryAfter = retryAfter
    this.payload = payload
  }
}

export async function requestJson<T>(
  url: string,
  init?: ApiRequestInit,
  request: typeof fetch = fetch,
): Promise<T> {
  const { auth, ...options } = init ?? {}
  const headers = new Headers(options.headers)
  const session = readAuthSession().session
  let token: string | undefined
  if (auth !== false && url.startsWith('/api/') && !headers.has('Authorization') && session) {
    if (session.expiresAt <= Date.now()) {
      endAuthSession(session.token, 'expired')
    } else {
      token = session.token
      headers.set('Authorization', `Bearer ${token}`)
    }
  }

  const response = await request(url, { ...options, headers })
  if (!response.ok) {
    let payload: ApiErrorResponse | null = null
    try {
      payload = (await response.json()) as ApiErrorResponse
    } catch {
      payload = null
    }
    if (token && (response.status === 401 || payload?.code === 'ACCOUNT_LOCKED')) {
      endAuthSession(token, payload?.code === 'ACCOUNT_LOCKED' ? 'locked' : 'expired')
    }
    throw new ApiRequestError(
      response.status,
      payload?.code ?? 'HTTP_ERROR',
      payload?.message ?? `Request failed with status ${response.status}`,
      response.headers.get('Retry-After'),
      payload,
    )
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}
