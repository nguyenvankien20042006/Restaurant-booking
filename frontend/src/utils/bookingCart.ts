import type { Reservation } from '../api/bookingApi.ts'
import { ApiRequestError } from '../api/httpClient.ts'
import { bookingTotal, validateBookingMenuItems } from './booking.ts'
import type { BookingItem } from './booking.ts'

const cartKey = 'restaurant.booking.cart.v1'
const editWindowMs = 120 * 60 * 1000
const decimal = /^\d+(?:\.\d{1,4})?$/

export function readBookingCart(): BookingItem[] {
  try {
    const value: unknown = JSON.parse(window.sessionStorage.getItem(cartKey) ?? 'null')
    if (Array.isArray(value) && value.every(isBookingItem) && !validateBookingMenuItems(value)
      && new Set(value.map((item) => item.menuItemId)).size === value.length) {
      return value
    }
  } catch {
    // The cart can still be used in memory.
  }
  return []
}

function isBookingItem(value: unknown): value is BookingItem {
  if (!value || typeof value !== 'object') return false
  const item = value as Partial<BookingItem>
  return Number.isSafeInteger(item.menuItemId) && typeof item.name === 'string'
    && typeof item.expectedUnitPrice === 'string' && decimal.test(item.expectedUnitPrice)
    && Number.isInteger(item.quantity) && (item.note === undefined || typeof item.note === 'string')
}

export function saveBookingCart(items: BookingItem[]) {
  try {
    if (items.length) window.sessionStorage.setItem(cartKey, JSON.stringify(items))
    else window.sessionStorage.removeItem(cartKey)
  } catch {
    // Browser storage can be unavailable.
  }
}

export function reservationCart(order: Reservation): BookingItem[] {
  return order.items.map((item) => ({
    menuItemId: item.menuItemId, name: item.itemName, quantity: item.quantity,
    expectedUnitPrice: item.unitPriceExact ?? String(item.unitPrice),
    note: item.note ?? undefined,
  }))
}

export function itemsEditDeadline(startTime: string) {
  return Date.parse(startTime) - editWindowMs
}

export function itemsEditIssue(order: Pick<Reservation, 'startTime' | 'status'>, now: number) {
  if (order.status !== 'PENDING' && order.status !== 'CONFIRMED') return 'Trạng thái hiện tại của đơn không cho phép sửa món.'
  if (!(now <= itemsEditDeadline(order.startTime))) return 'Bạn có thể sửa món trước giờ đến ít nhất 120 phút.'
  return ''
}

export type BookingPriceReview = {
  items: BookingItem[]
  changes: { menuItemId: number; name: string; before: string; after: string }[]
  beforeTotal: string
  afterTotal: string
}

function amount(exact: unknown, fallback: unknown) {
  const value = exact ?? fallback
  if (typeof value !== 'string' && typeof value !== 'number') return undefined
  const text = String(value)
  return decimal.test(text) ? text : undefined
}

export function bookingPriceReview(cause: unknown, items: BookingItem[]): BookingPriceReview | null {
  if (!(cause instanceof ApiRequestError) || cause.status !== 409 || cause.code !== 'PRICE_CHANGED') return null
  const details = cause.payload?.details
  if (!Array.isArray(details?.items)) return null
  const beforeTotal = amount(details.expectedTotalExact, details.expectedTotal)
  const afterTotal = amount(details.currentTotalExact, details.currentTotal)
  if (beforeTotal === undefined || afterTotal === undefined) return null

  const selected = new Map(items.map((item) => [item.menuItemId, item]))
  const changes = new Map<number, BookingPriceReview['changes'][number]>()
  for (const line of details.items) {
    const item = selected.get(line?.menuItemId)
    const before = amount(line?.expectedUnitPriceExact, line?.expectedUnitPrice)
    const after = amount(line?.currentUnitPriceExact, line?.currentUnitPrice)
    if (!item || before === undefined || after === undefined) return null
    changes.set(item.menuItemId, { menuItemId: item.menuItemId, name: item.name, before, after })
  }
  const updated = items.map((item) => {
    const change = changes.get(item.menuItemId)
    return change ? { ...item, expectedUnitPrice: change.after } : item
  })
  if (bookingTotal(updated) !== bookingTotal([{ expectedUnitPrice: afterTotal, quantity: 1 }])) return null
  return { items: updated, changes: [...changes.values()], beforeTotal, afterTotal }
}
