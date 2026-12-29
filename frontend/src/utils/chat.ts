import type { ChatResponse, MenuCard } from '../types/api.ts'
import { restaurantZone, type BookingItem } from './booking.ts'
import type { Availability, AvailableTable } from '../api/bookingApi.ts'
import { ApiRequestError } from '../api/httpClient.ts'
import { resolveDishImageUrl } from './dishImages.ts'

const CHAT_STORAGE_PREFIX = 'moc_chat_'
const CHAT_STORAGE_TTL_MS = 30 * 60 * 1000

export type StoredChatTurn = { message: string; response: ChatResponse }
type StoredChatState = {
  sessionId: string | null
  turns: StoredChatTurn[]
  language?: 'vi' | 'en'
  savedAt: number
}

function getSessionStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.sessionStorage : null
  } catch {
    return null
  }
}

export function readStoredChat(ownerKey: string, now = Date.now()): Omit<StoredChatState, 'savedAt'> | null {
  const storage = getSessionStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(CHAT_STORAGE_PREFIX + ownerKey)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredChatState> | null
    if (!parsed || typeof parsed.savedAt !== 'number' || now - parsed.savedAt > CHAT_STORAGE_TTL_MS) {
      storage.removeItem(CHAT_STORAGE_PREFIX + ownerKey)
      return null
    }
    const turns = Array.isArray(parsed.turns)
      ? parsed.turns.filter((t): t is StoredChatTurn => Boolean(t && typeof t.message === 'string' && t.response && typeof t.response.sessionId === 'string'))
      : []
    const sessionId = typeof parsed.sessionId === 'string' ? parsed.sessionId : null
    if (!sessionId && !turns.length) return null
    return {
      sessionId,
      turns,
      language: parsed.language === 'en' || parsed.language === 'vi' ? parsed.language : undefined,
    }
  } catch {
    storage.removeItem(CHAT_STORAGE_PREFIX + ownerKey)
    return null
  }
}

export function saveStoredChat(
  ownerKey: string,
  state: { sessionId: string | null; turns: StoredChatTurn[]; language?: 'vi' | 'en' },
  now = Date.now(),
) {
  const storage = getSessionStorage()
  if (!storage) return
  try {
    if (!state.sessionId && !state.turns.length) {
      storage.removeItem(CHAT_STORAGE_PREFIX + ownerKey)
      return
    }
    const payload: StoredChatState = {
      sessionId: state.sessionId,
      turns: state.turns,
      language: state.language,
      savedAt: now,
    }
    storage.setItem(CHAT_STORAGE_PREFIX + ownerKey, JSON.stringify(payload))
  } catch {
    // Ignore storage quota errors so chat still works in-memory.
  }
}

export function clearStoredChat(ownerKey: string) {
  const storage = getSessionStorage()
  if (!storage) return
  try {
    storage.removeItem(CHAT_STORAGE_PREFIX + ownerKey)
  } catch {
    // Ignore storage errors.
  }
}

const localHour = new Intl.DateTimeFormat('en-GB', {
  timeZone: restaurantZone, hour: '2-digit', hourCycle: 'h23',
})

export function welcomePrompts(en: boolean, date = new Date()) {
  const hour = Number(localHour.format(date))
  const meal = hour < 11
    ? (en ? ['Noodle soups', 'Breakfast ideas'] : ['Món nước', 'Gợi ý ăn sáng'])
    : hour < 17
      ? (en ? ['Rice dishes', 'Refreshing drinks'] : ['Món cơm', 'Đồ uống giải nhiệt'])
      : (en ? ['Combo for 4', 'Find a table tonight'] : ['Combo 4 người', 'Tìm bàn tối nay'])
  return { meal, shortcuts: en ? ['Menu', 'My reservations'] : ['Thực đơn', 'Đơn của tôi'] }
}

export function chatFailure(cause: unknown, en: boolean, now = Date.now()) {
  const error = cause instanceof ApiRequestError ? cause : null
  if (error?.status === 404 && error.code === 'CHAT_SESSION_NOT_FOUND') {
    return { kind: 'expired', message: en ? 'Your chat has expired.' : 'Phiên trò chuyện đã hết hạn.' } as const
  }
  if (error?.status === 429) {
    const raw = error.retryAfter?.trim() ?? ''
    const seconds = /^\d+$/.test(raw) ? Number(raw) : Math.ceil((Date.parse(raw) - now) / 1000)
    const wait = Number.isSafeInteger(seconds) && seconds > 0 ? seconds : 0
    return {
      kind: 'rate', until: now + wait * 1000,
      message: en ? 'Too many requests. Please try again.' : 'Quá nhiều yêu cầu. Bạn vui lòng thử lại.',
    } as const
  }
  if (!error || error.status >= 500) {
    return { kind: 'retry', message: en
      ? 'Could not reach Mộc. Retry or use the booking form.'
      : 'Chưa kết nối được với Mộc. Bạn có thể thử lại hoặc mở biểu mẫu đặt bàn.' } as const
  }
  return { kind: 'invalid', message: en
    ? 'Please check your selection and try again.'
    : 'Bạn kiểm tra lại lựa chọn rồi thử lại nhé.' } as const
}

export function alternativeSlots(availability: Availability) {
  return availability.alternatives ?? availability.alternativeSlots ?? []
}

export function draftSelection(startTime: string, partySize: number, areaId: number, en: boolean, table?: AvailableTable) {
  const label = table ? (en ? 'Table ' : 'Bàn ') + table.code + ' · ' : ''
  return {
    message: label + startTime.slice(0, 10) + ' ' + startTime.slice(11, 16) + ' · ' + partySize + (en ? ' guests' : ' khách'),
    options: table ? { areaId, tableId: table.id } : { areaId },
  }
}

export function dishPresentation(card: MenuCard, en: boolean) {
  const image = resolveDishImageUrl(card.nameVi || card.name, card.imageUrl)
  const badges = []
  const count = card.orderCount ?? 0
  if (count >= 3) badges.push({ tone: 'popular', label: en ? 'Best seller' : 'Bán chạy' })
  else if (count >= 1) badges.push({ tone: 'ordered', label: (en ? 'Ordered ' : 'Đã đặt ') + count })
  if (card.vegetarian === true) badges.push({ tone: 'veg', label: en ? 'Vegetarian' : 'Chay' })
  if ((card.spicyLevel ?? 0) >= 2) badges.push({ tone: 'spice', label: en ? 'Spicy' : 'Cay' })
  if (card.spicyLevel === 1) badges.push({ tone: 'spice', label: en ? 'Mild' : 'Ít cay' })
  return { image, badges }
}

export function receptionLinks(response: ChatResponse) {
  const info = response.handoffToStaff && response.handoffInfo
  if (!info) return []
  const links = []
  const phone = info.hotline?.replace(/[\s().-]/g, '')
  if (phone && /^\+?\d+$/.test(phone)) links.push({ href: 'tel:' + phone, label: info.hotline })
  const email = info.email?.trim()
  if (email && /^[^\s@?#]+@[^\s@?#]+$/.test(email)) links.push({ href: 'mailto:' + email, label: email })
  return links
}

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
