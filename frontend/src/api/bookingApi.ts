import { requestJson } from './httpClient.ts'

export type BookingSearch = {
  date: string
  time: string
  partySize: number
  areaId?: number
}

export type AvailableTable = {
  id: number
  code: string
  capacity: number
  areaId: number
  areaName: string
}

export type BookingSlot = { startTime: string; endTime: string; tables: AvailableTable[] }

export type Availability = BookingSlot & {
  partySize: number
  areaId: number | null
  alternatives: (BookingSlot & { areaId: number; areaName: string })[]
  alternativeSlots?: Availability['alternatives']
  guidance: string | null
}

export type ReservationStatus = 'PENDING' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'NO_SHOW'

export type ReservationSummary = {
  id: number
  code: string
  tableId: number
  tableCode: string
  startTime: string
  endTime: string
  createdAt?: string | null
  partySize: number
  status: ReservationStatus
  estimatedTotal: number
  estimatedTotalExact?: string
}

export type Reservation = ReservationSummary & {
  areaId: number
  areaName: string
  contactName: string
  contactPhone: string
  note: string | null
  source: string
  cancellationReason: string | null
  cancellationType?: 'REJECTED' | 'STAFF_CANCELLED' | 'CUSTOMER_CANCELLED' | 'SYSTEM_EXPIRED' | null
  items: {
    menuItemId: number
    itemName: string
    unitPrice: number
    unitPriceExact?: string
    quantity: number
    note: string | null
    lineTotal: number
    lineTotalExact?: string
  }[]
}

export type ReservationPage = {
  items: ReservationSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export type ReservationItemsWrite = {
  items: { menuItemId: number; quantity: number; expectedUnitPrice: string; note?: string }[]
  expectedTotal: string
}

export type ReservationWrite = ReservationItemsWrite & {
  tableId: number
  startTime: string
  partySize: number
  contactName: string
  contactPhone: string
  note: string | null
}

const reservations = '/api/v1/reservations'

export function findAvailability(search: BookingSearch, signal?: AbortSignal) {
  const params = new URLSearchParams({ date: search.date, time: search.time, partySize: String(search.partySize) })
  if (search.areaId !== undefined) params.set('areaId', String(search.areaId))
  return requestJson<Availability>(`/api/v1/availability?${params}`, { signal, auth: false })
}

export function createReservation(data: ReservationWrite, key: string) {
  return requestJson<Reservation>(reservations, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': key },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  })
}

export function listMyReservations(page: number, status?: ReservationStatus, signal?: AbortSignal) {
  const query = new URLSearchParams({ page: String(page) })
  if (status) query.set('status', status)
  return requestJson<ReservationPage>(`${reservations}/me?${query}`, { signal })
}

export function getReservation(code: string, signal?: AbortSignal) {
  return requestJson<Reservation>(`${reservations}/${encodeURIComponent(code)}`, { signal })
}

export function updateReservationItems(id: number, data: ReservationItemsWrite) {
  return requestJson<Reservation>(`${reservations}/${id}/items`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  })
}

export function cancelReservation(id: number, reason: string) {
  return requestJson<Reservation>(`${reservations}/${id}/cancel`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
    signal: AbortSignal.timeout(15000),
  })
}
