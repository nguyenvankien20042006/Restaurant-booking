import { useSyncExternalStore } from 'react'
import { readAuthSession, subscribeToAuthSession } from './authSession'

export function useAuthStore() {
  return useSyncExternalStore(subscribeToAuthSession, readAuthSession, readAuthSession)
}
