import { requestJson } from './httpClient.ts'

export type FloorArea = {
  id: number
  name: string
  description: string | null
  sortOrder: number
  active: boolean
}

export type TableStatus = 'ACTIVE' | 'INACTIVE'

export type DiningTable = {
  id: number
  areaId: number
  code: string
  capacity: number
  positionX: number | null
  positionY: number | null
  note: string | null
  status: TableStatus
}

export type AffectedReservation = {
  id: number
  code: string
  startTime: string
  partySize: number
  status: 'PENDING' | 'CONFIRMED'
  needsTableChange: boolean
}

export type AreaWrite = Omit<FloorArea, 'id'>
export type TableWrite = Omit<DiningTable, 'id' | 'status'>
export type TableFilters = { areaId?: number; minCapacity?: number }

const publicAreas = '/api/v1/areas'
const publicTables = '/api/v1/tables'
const adminAreas = '/api/v1/admin/areas'
const adminTables = '/api/v1/admin/tables'

export function listAreas(signal?: AbortSignal) {
  return requestJson<FloorArea[]>(publicAreas, { signal, auth: false })
}

export function listTables({ areaId, minCapacity }: TableFilters = {}, signal?: AbortSignal) {
  const params = new URLSearchParams()
  if (areaId !== undefined) params.set('areaId', String(areaId))
  if (minCapacity !== undefined) params.set('minCapacity', String(minCapacity))
  return requestJson<DiningTable[]>(`${publicTables}${params.size ? `?${params}` : ''}`, { signal, auth: false })
}

export function listAdminAreas(signal?: AbortSignal) {
  return requestJson<FloorArea[]>(adminAreas, { signal })
}

export function listAdminTables(signal?: AbortSignal) {
  return requestJson<DiningTable[]>(adminTables, { signal })
}

function writeFloor<T>(url: string, method: 'POST' | 'PUT' | 'PATCH', data: object) {
  return requestJson<T>(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
}

export function saveArea(data: AreaWrite, id?: number) {
  return id === undefined ? writeFloor<FloorArea>(adminAreas, 'POST', data)
    : writeFloor<FloorArea>(`${adminAreas}/${id}`, 'PUT', data)
}

export function saveTable(data: TableWrite, id?: number) {
  return id === undefined ? writeFloor<DiningTable>(adminTables, 'POST', data)
    : writeFloor<DiningTable>(`${adminTables}/${id}`, 'PUT', data)
}

export function changeTableStatus(id: number, status: TableStatus) {
  return writeFloor<{ table: DiningTable; affectedReservations: AffectedReservation[] }>(
    `${adminTables}/${id}/status`, 'PATCH', { status },
  )
}

export function deleteArea(id: number) {
  return requestJson<void>(`${adminAreas}/${id}`, { method: 'DELETE' })
}

export function deleteTable(id: number) {
  return requestJson<void>(`${adminTables}/${id}`, { method: 'DELETE' })
}
