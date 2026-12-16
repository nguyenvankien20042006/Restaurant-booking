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

export type StaffAction = 'confirm' | 'reject' | 'cancel' | 'change-table'
type StaffCommand = { action: 'confirm' } | { action: 'reject' | 'cancel'; reason: string }
  | { action: 'change-table'; tableId: number }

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

export function changeStaffReservation(id: number, { action, ...body }: StaffCommand) {
  return requestJson<Reservation>(`${path}/${id}/${action}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  })
}
