import type { ConnectionStatus } from '../types/api'

export type { ConnectionStatus }

export async function checkConnection(
  signal: AbortSignal,
  request: typeof fetch = fetch,
): Promise<Exclude<ConnectionStatus, 'checking'>> {
  try {
    const response = await request('/api/health', { signal, cache: 'no-store' })
    if (!response.ok) return 'unavailable'

    const body: unknown = await response.json()
    return typeof body === 'object' && body !== null && 'status' in body && body.status === 'UP'
      ? 'connected'
      : 'unavailable'
  } catch {
    return 'unavailable'
  }
}
