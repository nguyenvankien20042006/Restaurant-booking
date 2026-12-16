import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createReservation, findAvailability, getReservation, listMyReservations } from '../src/api/bookingApi.ts'
import { endAuthSession, startAuthSession } from '../src/stores/authSession.ts'
import { bookingDateTime, bookingTotal, reservationWrite, validateBookingMenuItems } from '../src/utils/booking.ts'
import { bookingAttempt } from '../src/utils/bookingAttempt.ts'
import { formatVnd } from '../src/utils/format.ts'

const draft = {
  search: { date: '2026-12-27', time: '19:00', partySize: 4, areaId: 2 },
  choice: {
    table: { id: 14, code: 'PT-14', capacity: 4, areaId: 3, areaName: 'Phòng trong' },
    startTime: '2026-12-27T18:30:00+07:00', endTime: '2026-12-27T20:30:00+07:00',
  },
  items: [{ menuItemId: 21, name: 'Món mẫu', quantity: 2, expectedUnitPrice: '85000.1251' }],
}

afterEach(() => endAuthSession())

test('sends public search without a token and authenticates order writes and reads', async (context) => {
  startAuthSession({ token: 't12-token', tokenType: 'Bearer', expiresIn: 3600 })
  const calls = []
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    calls.push({
      url, method: options.method ?? 'GET', auth: options.headers.get('Authorization'),
      key: options.headers.get('Idempotency-Key'), body: options.body && JSON.parse(options.body),
    })
    return Response.json({ code: 'RB261227-AB123' })
  })

  const payload = reservationWrite(draft, ' Khách mẫu ', '0901234567', ' ')
  await findAvailability(draft.search)
  await createReservation(payload, '093bcb80-998c-4052-844d-51c8f7569c2f')
  await listMyReservations(1, 'PENDING')
  await getReservation('RB261227-AB123')

  assert.deepEqual(calls.map(({ url, method, auth }) => [url, method, auth]), [
    ['/api/v1/availability?date=2026-12-27&time=19%3A00&partySize=4&areaId=2', 'GET', null],
    ['/api/v1/reservations', 'POST', 'Bearer t12-token'],
    ['/api/v1/reservations/me?page=1&status=PENDING', 'GET', 'Bearer t12-token'],
    ['/api/v1/reservations/RB261227-AB123', 'GET', 'Bearer t12-token'],
  ])
  assert.equal(calls[1].key, '093bcb80-998c-4052-844d-51c8f7569c2f')
  assert.deepEqual(calls[1].body, {
    tableId: 14, startTime: '2026-12-27T18:30:00+07:00', partySize: 4,
    contactName: 'Khách mẫu', contactPhone: '0901234567', note: null,
    items: [{ menuItemId: 21, quantity: 2, expectedUnitPrice: '85000.1251' }], expectedTotal: '170000.2502',
  })
})

test('retains the key for an unchanged retry and obtains a new key if the payload changes', async () => {
  const data = reservationWrite(draft, 'Khách', '0901234567', '')
  const first = await bookingAttempt(1, data)
  assert.match(first.key, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
  assert.deepEqual(await bookingAttempt(1, { ...data }, first), first)
  const changed = await bookingAttempt(1, { ...data, note: 'Bàn yên tĩnh' }, first)
  assert.notEqual(changed.key, first.key)
})

test('formats restaurant time and calculates and displays exact decimal VND totals', () => {
  assert.equal(bookingDateTime('2026-12-27T17:00:00Z'), '28/12/2026 00:00')
  assert.equal(bookingTotal([]), '0')
  assert.equal(bookingTotal([{ expectedUnitPrice: '999999999999999.9999', quantity: 2 }]), '1999999999999999.9998')
  assert.equal(formatVnd('1999999999999999.9998'), '1.999.999.999.999.999,9998 VND')
  assert.deepEqual(reservationWrite({ ...draft, items: [] }, 'Khách', '0901234567', '').items, [])
  assert.equal(validateBookingMenuItems([{ quantity: 30 }, { quantity: 20 }]), '')
  assert.match(validateBookingMenuItems([{ quantity: 30 }, { quantity: 21 }]), /50 phần/)
  assert.match(validateBookingMenuItems(Array.from({ length: 31 }, () => ({ quantity: 1 }))), /30 món/)
  assert.match(validateBookingMenuItems([], true), /0 đến 50/)
})
