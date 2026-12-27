import type { ChatOptions, ChatResponse } from '../types/api.ts'
import type { Reservation } from './bookingApi.ts'
import { requestJson } from './httpClient.ts'

const CHAT_TIMEOUT_MS = 15000

export function sendChatMessage(message: string, sessionId: string | null, options: ChatOptions = {}): Promise<ChatResponse> {
  return requestJson<ChatResponse>('/api/v1/chat/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...options, message, sessionId }),
    signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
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
  return requestJson<void>(`/api/v1/chat/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
  })
}
