import type { AuthResponse, User } from '../types/auth.ts'

const storageKey = 'restaurant.auth'

type StoredSession = { token: string; expiresAt: number }
type SessionEnd = 'expired' | 'locked'
type AuthState = { session: StoredSession | null; user: User | null; endedBy: SessionEnd | null }

function restoreStoredSession(): StoredSession | null {
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(storageKey) ?? 'null') as Partial<StoredSession> | null
    if (typeof stored?.token === 'string' && stored.token.length > 0
      && typeof stored.expiresAt === 'number' && stored.expiresAt > Date.now()) {
      return { token: stored.token, expiresAt: stored.expiresAt }
    }
    window.sessionStorage.removeItem(storageKey)
  } catch {
    // Storage can be unavailable or contain an old value.
  }
  return null
}

let state: AuthState = { session: restoreStoredSession(), user: null, endedBy: null }
const listeners = new Set<() => void>()

function publish(next: AuthState) {
  state = next
  for (const listener of listeners) listener()
}

function persist(session: StoredSession | null) {
  try {
    if (session) window.sessionStorage.setItem(storageKey, JSON.stringify(session))
    else window.sessionStorage.removeItem(storageKey)
  } catch {
    // Keep the active session in memory when storage is unavailable.
  }
}

export function readAuthSession() {
  return state
}

export function subscribeToAuthSession(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function startAuthSession(response: AuthResponse) {
  const session = { token: response.token, expiresAt: Date.now() + response.expiresIn * 1000 }
  persist(session)
  publish({ session, user: response.user, endedBy: null })
}

export function updateAuthUser(token: string, user: User) {
  if (state.session?.token === token) publish({ ...state, user })
}

export function endAuthSession(token?: string, endedBy: SessionEnd | null = null) {
  if (token && state.session?.token !== token) return
  persist(null)
  publish({ session: null, user: null, endedBy })
}
