import type { ApiErrorResponse } from '../types/api'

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
  init?: RequestInit,
  request: typeof fetch = fetch,
): Promise<T> {
  const response = await request(url, init)
  if (!response.ok) {
    let payload: ApiErrorResponse | null = null
    try {
      payload = (await response.json()) as ApiErrorResponse
    } catch {
      payload = null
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
