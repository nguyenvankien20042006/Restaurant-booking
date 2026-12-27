import type { ChatResponse, MenuCard } from '../types/api.ts'
import type { BookingItem } from './booking.ts'

export function remainingSeconds(expiresAt: string, now: number) {
  const expiry = Date.parse(expiresAt)
  return Number.isFinite(expiry) ? Math.max(0, Math.ceil((expiry - now) / 1000)) : 0
}

export function canConfirmDraft(response?: ChatResponse) {
  return Boolean(response?.draft && !response.handoffToStaff && response.actions?.includes('CONFIRM_DRAFT'))
}

export function invalidateSelection(response: ChatResponse): ChatResponse {
  return {
    ...response, draft: null, cart: [], cards: [], availability: null,
    actions: response.actions?.filter(action => action !== 'CONFIRM_DRAFT'),
  }
}

export function chatCart(items: MenuCard[]): BookingItem[] {
  return items.map(({ menuItemId, name, quantity, unitPrice }) => ({
    menuItemId, name, quantity, expectedUnitPrice: String(unitPrice),
  }))
}

export function chatPrefill(result?: ChatResponse) {
  const form = result?.bookingForm
  const draft = result?.draft
  return {
    date: draft?.startTime.slice(0, 10) ?? form?.date ?? undefined,
    time: draft?.startTime.slice(11, 16) ?? form?.time?.slice(0, 5),
    partySize: draft?.partySize ?? form?.partySize ?? undefined,
    areaId: draft?.table.areaId ?? result?.availability?.areaId ?? undefined,
  }
}

export function changeQuantity(items: MenuCard[], dish: MenuCard, quantity: number) {
  const others = items.filter((item) => item.menuItemId !== dish.menuItemId)
    .map(({ menuItemId, quantity }) => ({ menuItemId, quantity }))
  if (quantity > 0) others.push({ menuItemId: dish.menuItemId, quantity })
  return others
}

export function confirmationAttempt() {
  let current: { draftId: string; key: string } | undefined
  let sending = false
  return async function submit<T>(draftId: string, send: (id: string, key: string) => Promise<T>) {
    if (sending) return
    if (current?.draftId !== draftId) current = { draftId, key: crypto.randomUUID() }
    sending = true
    try {
      return await send(draftId, current.key)
    } finally {
      sending = false
    }
  }
}
