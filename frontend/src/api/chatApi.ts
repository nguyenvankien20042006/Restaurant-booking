import type { ChatResponse } from '../types/api'
import { requestJson } from './httpClient'

const CHAT_TIMEOUT_MS = 7000

export function sendChatMessage(message: string, sessionId: string | null): Promise<ChatResponse> {
  return requestJson<ChatResponse>('/api/v1/chat/messages', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message, sessionId }),
    signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
  })
}

export function deleteChatSession(sessionId: string): Promise<void> {
  return requestJson<void>(`/api/v1/chat/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
    signal: AbortSignal.timeout(CHAT_TIMEOUT_MS),
  })
}
