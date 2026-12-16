import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  changeTableStatus, deleteArea, deleteTable, listAdminAreas, listAdminTables, listAreas, listTables, saveArea, saveTable,
} from '../src/api/floorApi.ts'
import { ApiRequestError } from '../src/api/httpClient.ts'
import { endAuthSession, startAuthSession } from '../src/stores/authSession.ts'
import { floorError } from '../src/utils/floor.ts'
import { formatDateTimeVi } from '../src/utils/format.ts'

const area = { name: 'Sân vườn', description: null, active: true, sortOrder: 2 }
const table = { code: 'SV-2', areaId: 4, capacity: 8, positionX: 0, positionY: null, note: null }
const affected = {
  table: { ...table, id: 7, status: 'INACTIVE' },
  affectedReservations: [{
    id: 12, code: 'RB261220-QA001', startTime: '2026-12-20T19:00:00+07:00',
    status: 'CONFIRMED', partySize: 6, needsTableChange: true,
  }],
}

afterEach(() => endAuthSession())

function captureFloorRequests(context) {
  startAuthSession({ token: 'floor-test-token', tokenType: 'Bearer', expiresIn: 3600 })
  const requests = []
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    const method = options.method ?? 'GET'
    requests.push({
      url, method, auth: options.headers.get('Authorization'), signal: options.signal,
      body: options.body === undefined ? undefined : JSON.parse(options.body),
    })
    if (method === 'DELETE') return new Response(null, { status: 204 })
    return Response.json(method === 'PATCH' ? affected : [])
  })
  return requests
}

test('lists public areas and filtered tables without sending the session token', async (context) => {
  const requests = captureFloorRequests(context)
  const { signal } = new AbortController()
  await listAreas(signal)
  await listTables({}, signal)
  await listTables({ areaId: 4, minCapacity: 6 }, signal)

  assert.deepEqual(requests.map(({ url }) => url), [
    '/api/v1/areas', '/api/v1/tables', '/api/v1/tables?areaId=4&minCapacity=6',
  ])
  assert.ok(requests.every((request) => request.auth === null && request.signal === signal))
})

test('uses authenticated admin CRUD and returns affected reservations after deactivation', async (context) => {
  const requests = captureFloorRequests(context)
  await listAdminAreas()
  await listAdminTables()
  await saveArea(area)
  await saveArea({ ...area, active: false }, 4)
  await saveTable(table)
  await saveTable({ ...table, capacity: 6 }, 7)
  assert.deepEqual(await changeTableStatus(7, 'INACTIVE'), affected)
  await changeTableStatus(7, 'ACTIVE')
  assert.equal(await deleteTable(7), undefined)
  assert.equal(await deleteArea(4), undefined)

  assert.ok(requests.every((request) => request.auth === 'Bearer floor-test-token'))
  assert.deepEqual(requests.map(({ url, method, body }) => [url, method, body]), [
    ['/api/v1/admin/areas', 'GET', undefined],
    ['/api/v1/admin/tables', 'GET', undefined],
    ['/api/v1/admin/areas', 'POST', area],
    ['/api/v1/admin/areas/4', 'PUT', { ...area, active: false }],
    ['/api/v1/admin/tables', 'POST', table],
    ['/api/v1/admin/tables/7', 'PUT', { ...table, capacity: 6 }],
    ['/api/v1/admin/tables/7/status', 'PATCH', { status: 'INACTIVE' }],
    ['/api/v1/admin/tables/7/status', 'PATCH', { status: 'ACTIVE' }],
    ['/api/v1/admin/tables/7', 'DELETE', undefined],
    ['/api/v1/admin/areas/4', 'DELETE', undefined],
  ])
})

test('localizes floor conflicts and renders affected reservations in restaurant time', () => {
  assert.match(floorError(new ApiRequestError(409, 'AREA_NOT_EMPTY', ''), ''), /chuyển hoặc xóa các bàn/)
  assert.match(floorError(new ApiRequestError(409, 'AREA_HAS_ACTIVE_TABLES', ''), ''), /ngừng sử dụng các bàn/)
  assert.match(floorError(new ApiRequestError(409, 'TABLE_CODE_EXISTS', ''), ''), /Mã bàn đã tồn tại/)
  assert.match(floorError(new ApiRequestError(409, 'TABLE_CAPACITY_CONFLICT', ''), ''), /Sức chứa mới thấp hơn/)
  assert.match(floorError(new ApiRequestError(409, 'TABLE_IN_SERVICE', ''), ''), /đang phục vụ/)
  assert.match(floorError(new ApiRequestError(429, 'RATE_LIMITED', '', '30'), ''), /30 giây/)
  assert.equal(formatDateTimeVi('2026-12-20T17:05:00Z', 'Asia/Ho_Chi_Minh'), '21/12/2026 00:05')
})
