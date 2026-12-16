import type { ReservationWrite } from '../api/bookingApi.ts'

const storagePrefix = 'restaurant.booking.attempt.'
const uuidV4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

type Attempt = { fingerprint: string; key: string }

export async function bookingAttempt(userId: number, payload: ReservationWrite, last?: Attempt) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${userId}:${JSON.stringify(payload)}`))
  const fingerprint = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')
  const slot = storagePrefix + userId
  if (last?.fingerprint === fingerprint) return last
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(slot) ?? 'null') as Partial<Attempt> | null
    if (stored?.fingerprint === fingerprint && typeof stored.key === 'string' && uuidV4.test(stored.key)) {
      return { fingerprint, key: stored.key }
    }
  } catch {
    // The current page can still retain a key when browser storage is unavailable.
  }

  const attempt = { fingerprint, key: crypto.randomUUID() }
  try {
    window.sessionStorage.setItem(slot, JSON.stringify(attempt))
  } catch {
    // The caller retains the attempt in memory.
  }
  return attempt
}

export function clearBookingAttempt(userId: number) {
  try {
    window.sessionStorage.removeItem(storagePrefix + userId)
  } catch {
    // There may be no session storage to clear.
  }
}
