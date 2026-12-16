import type { ApiRequestError } from '../api/httpClient.ts'

export function rateLimitMessage(error: ApiRequestError) {
  if (error.status !== 429) return undefined

  const wait = Number(error.retryAfter)
  return Number.isFinite(wait) && wait > 0
    ? `Quá nhiều yêu cầu. Vui lòng thử lại sau ${wait} giây.`
    : 'Quá nhiều yêu cầu. Vui lòng thử lại sau.'
}
