import type { ChatOptions, ChatResponse } from '../types/api.ts'
import type { Reservation } from './bookingApi.ts'
import { readAuthSession } from '../stores/authSession.ts'
import { ApiRequestError, requestJson } from './httpClient.ts'

const CHAT_TIMEOUT_MS = 20000

// Fetch a fresh masked token before each cookie-backed write, including the first turn after login.
async function chatWrite<T>(url: string, init: RequestInit): Promise<T> {
  const signal = AbortSignal.timeout(CHAT_TIMEOUT_MS)
  const session = readAuthSession().session
  const send = async () => {
    const { token } = await requestJson<{ token: string }>('/api/v1/chat/csrf', {
      auth: false, cache: 'no-store', signal,
    })
    if (!token || session !== readAuthSession().session) throw new Error('Chat request context changed')
    const headers = new Headers(init.headers)
    headers.set('X-XSRF-TOKEN', token)
    return requestJson<T>(url, { ...init, headers, signal })
  }
  try {
    return await send()
  } catch (error) {
    // A different tab may have replaced the cookie. Only retry a rejection before controller execution.
    if (error instanceof ApiRequestError && error.status === 403 && error.code === 'CSRF_INVALID') {
      return send()
    }
    throw error
  }
}

export function sendChatMessage(message: string, sessionId: string | null, options: ChatOptions = {}): Promise<ChatResponse> {
  return chatWrite<ChatResponse>('/api/v1/chat/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...options, message, sessionId }),
  })
}

export function confirmChatDraft(draftId: string, key: string) {
  return requestJson<Reservation>(`/api/v1/chat/drafts/${encodeURIComponent(draftId)}/confirm`, {
    method: 'POST',
    headers: { 'Idempotency-Key': key },
    signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
  })
}

export function deleteChatSession(sessionId: string): Promise<void> {
  return chatWrite<void>(`/api/v1/chat/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  })
}
