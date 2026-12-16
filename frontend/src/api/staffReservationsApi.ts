import type { Reservation, ReservationStatus } from './bookingApi.ts'
import { requestJson } from './httpClient.ts'

export type StaffReservationSummary = {
  id: number
  code: string
  tableId: number
  tableCode: string
  areaId: number
  areaName: string
  startTime: string
  endTime: string
  partySize: number
  contactName: string
  contactPhone: string
  status: ReservationStatus
  needsTableChange: boolean
}

export type StaffReservationPage = {
  date: string
  items: StaffReservationSummary[]
  page: number
  size: number
  totalElements: number
  totalPages: number
}

export type ItemWarning = {
  menuItemId: number
  itemName: string
  code: 'MENU_ITEM_SOLD_OUT' | 'MENU_ITEM_UNAVAILABLE'
}

export type StaffReservationDetail = {
  reservation: Reservation
  needsTableChange: boolean
  approvalDeadline: string
  checkInWindow: CheckInWindow
  itemWarnings: ItemWarning[]
}

export type ReservationLog = {
  id: number
  actorId: number | null
  actorRole: string
  action: string
  oldStatus: ReservationStatus | null
  newStatus: ReservationStatus
  previousTableId: number | null
  previousTableCode: string | null
  newTableId: number | null
  newTableCode: string | null
  reason: string | null
  createdAt: string
}

export type StaffAction = 'confirm' | 'reject' | 'cancel' | 'change-table' | 'check-in' | 'complete'
export type CheckInWindow = { opensAt: string; closesAt: string }
type StaffCommand = { action: 'confirm' | 'check-in' | 'complete' } | { action: 'reject' | 'cancel'; reason: string }
  | { action: 'change-table'; tableId: number }

export type CheckInMatch = { order: StaffReservationSummary; window: CheckInWindow }

export type FloorSlot = {
  id: number
  code: string
  status: ReservationStatus
  startTime: string
  endTime: string
  partySize: number
}

export type FloorMapTable = {
  id: number
  code: string
  areaId: number
  areaName: string
  capacity: number
  status: 'INACTIVE' | 'IN_SERVICE' | 'BOOKED' | 'FREE'
  current: FloorSlot | null
  next: FloorSlot | null
  nextConfirmedWarning: FloorSlot | null
}

export type FloorMap = { at: string; tables: FloorMapTable[] }

const path = '/api/v1/staff/reservations'

export function listStaffReservations(filters: URLSearchParams, signal?: AbortSignal) {
  const query = filters.toString()
  return requestJson<StaffReservationPage>(query ? `${path}?${query}` : path, { signal })
}

export function getStaffReservation(id: number, signal?: AbortSignal) {
  return requestJson<StaffReservationDetail>(`${path}/${id}`, { signal })
}

export function getReservationLogs(id: number, signal?: AbortSignal) {
  return requestJson<ReservationLog[]>(`${path}/${id}/logs`, { signal })
}

export function lookupCheckIn(query: string, signal?: AbortSignal) {
  const params = new URLSearchParams({ q: query })
  return requestJson<CheckInMatch[]>(`/api/v1/staff/check-in/lookup?${params}`, { signal })
}

export function getFloorMap(signal?: AbortSignal) {
  return requestJson<FloorMap>('/api/v1/staff/floor-map', { signal })
}

export function changeStaffReservation(id: number, { action, ...body }: StaffCommand) {
  return requestJson<Reservation>(`${path}/${id}/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
}
