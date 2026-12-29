import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import { createReservation, findAvailability, getReservation, listMyReservations, updateReservationItems } from '../src/api/bookingApi.ts'
import { ApiRequestError } from '../src/api/httpClient.ts'
import { endAuthSession, startAuthSession } from '../src/stores/authSession.ts'
import { bookingDateTime, bookingError, bookingTotal, overlappingReservationCode, reservationItemsWrite, reservationWrite, validateBookingMenuItems } from '../src/utils/booking.ts'
import { extractFieldErrors } from '../src/utils/httpErrors.ts'
import { floorError } from '../src/utils/floor.ts'
import { menuError } from '../src/utils/menu.ts'
import { bookingAttempt } from '../src/utils/bookingAttempt.ts'
import { bookingPriceReview, itemsEditIssue, readBookingCart, saveBookingCart } from '../src/utils/bookingCart.ts'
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
  await updateReservationItems(1024, reservationItemsWrite([{ ...draft.items[0], note: ' Ít cay ' }]))

  assert.deepEqual(calls.map(({ url, method, auth }) => [url, method, auth]), [
    ['/api/v1/availability?date=2026-12-27&time=19%3A00&partySize=4&areaId=2', 'GET', null],
    ['/api/v1/reservations', 'POST', 'Bearer t12-token'],
    ['/api/v1/reservations/me?page=1&status=PENDING', 'GET', 'Bearer t12-token'],
    ['/api/v1/reservations/RB261227-AB123', 'GET', 'Bearer t12-token'],
    ['/api/v1/reservations/1024/items', 'PUT', 'Bearer t12-token'],
  ])
  assert.equal(calls[1].key, '093bcb80-998c-4052-844d-51c8f7569c2f')
  assert.deepEqual(calls[1].body, {
    tableId: 14, startTime: '2026-12-27T18:30:00+07:00', partySize: 4,
    contactName: 'Khách mẫu', contactPhone: '0901234567', note: null,
    items: [{ menuItemId: 21, quantity: 2, expectedUnitPrice: '85000.1251' }], expectedTotal: '170000.2502',
  })
  assert.equal(calls[4].key, null)
  assert.deepEqual(calls[4].body, {
    items: [{ menuItemId: 21, quantity: 2, expectedUnitPrice: '85000.1251', note: 'Ít cay' }],
    expectedTotal: '170000.2502',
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
  assert.equal(validateBookingMenuItems([{ quantity: 30 }, { quantity: 30 }]), '')
  assert.match(validateBookingMenuItems([{ quantity: 51 }]), /0 đến 50/)
  assert.match(validateBookingMenuItems(Array.from({ length: 31 }, () => ({ quantity: 1 }))), /30 món/)
  assert.match(validateBookingMenuItems([], true), /0 đến 50/)
})

test('restores only valid session cart lines with quantities and notes', (context) => {
  const storage = new Map()
  globalThis.window = {
    sessionStorage: {
      getItem: (key) => storage.get(key),
      setItem: (key, value) => storage.set(key, value),
      removeItem: (key) => storage.delete(key),
    },
  }
  context.after(() => { delete globalThis.window })
  const cart = [{ ...draft.items[0], note: 'Để riêng nước chấm' }]
  saveBookingCart(cart)
  assert.deepEqual(readBookingCart(), cart)
  saveBookingCart([...cart, ...cart])
  assert.deepEqual(readBookingCart(), [])
  saveBookingCart([{ ...cart[0], expectedUnitPrice: 'dữ liệu cũ' }])
  assert.deepEqual(readBookingCart(), [])
  saveBookingCart([])
  assert.equal(storage.size, 0)
})

test('keeps both price differences and decimal precision when the total stays the same', async () => {
  const first = { ...draft.items[0], quantity: 1, expectedUnitPrice: '999999999999999.9998', note: 'Ít cay' }
  const second = { ...first, menuItemId: 22, expectedUnitPrice: '1000.0001' }
  const items = [first, second]
  const conflict = new ApiRequestError(409, 'PRICE_CHANGED', 'Review prices', null, {
    details: {
      expectedTotalExact: '1000000000000999.9999', currentTotalExact: '1000000000000999.9999',
      items: [
        { menuItemId: 21, expectedUnitPriceExact: '999999999999999.9998', currentUnitPriceExact: '999999999999999.9999' },
        { menuItemId: 22, expectedUnitPrice: 1000.0001, currentUnitPrice: 1000 },
      ],
    },
  })
  const review = bookingPriceReview(conflict, items)
  assert.equal(review.beforeTotal, review.afterTotal)
  assert.equal(review.changes.length, 2)
  assert.equal(review.items[0].expectedUnitPrice, '999999999999999.9999')
  assert.equal(review.items[0].note, 'Ít cay')
  const before = reservationWrite({ ...draft, items }, 'Khách', '0901234567', '')
  const after = reservationWrite({ ...draft, items: review.items }, 'Khách', '0901234567', '')
  assert.equal(before.expectedTotal, after.expectedTotal)
  const original = await bookingAttempt(1, before)
  assert.notEqual((await bookingAttempt(1, after, original)).key, original.key)
})

test('checks editable reservation statuses and the exact 120-minute boundary', () => {
  const startTime = '2026-12-30T19:00:00+07:00'
  const cutoff = Date.parse('2026-12-30T17:00:00+07:00')
  for (const status of ['PENDING', 'CONFIRMED']) assert.equal(itemsEditIssue({ startTime, status }, cutoff), '')
  assert.match(itemsEditIssue({ startTime, status: 'CONFIRMED' }, cutoff + 1), /120 phút/)
  assert.match(itemsEditIssue({ startTime, status: 'COMPLETED' }, cutoff), /Trạng thái/)
})

test('explains overlapping reservations with conflicting order details and fallback copy', () => {
  const withDetails = new ApiRequestError(422, 'CUSTOMER_OVERLAPPING_RESERVATION', 'Overlap', null, {
    details: {
      code: 'RB261229-AADQ2',
      startTime: '2026-12-29T19:00:00+07:00',
      endTime: '2026-12-29T21:00:00+07:00',
    },
  })
  assert.equal(
    bookingError(withDetails, 'Fallback'),
    'Bạn đã có đơn RB261229-AADQ2 khung 29/12/2026 19:00–21:00 (mỗi lượt giữ 120 phút). Vui lòng chọn giờ cách đơn cũ ít nhất 2 tiếng hoặc sang ngày khác.',
  )
  const crossDay = new ApiRequestError(422, 'CUSTOMER_OVERLAPPING_RESERVATION', 'Overlap', null, {
    details: {
      code: 'RB261229-CROSS',
      startTime: '2026-12-29T23:00:00+07:00',
      endTime: '2026-12-30T01:00:00+07:00',
    },
  })
  assert.equal(
    bookingError(crossDay, 'Fallback'),
    'Bạn đã có đơn RB261229-CROSS khung 29/12/2026 23:00 – 30/12/2026 01:00 (mỗi lượt giữ 120 phút). Vui lòng chọn giờ cách đơn cũ ít nhất 2 tiếng hoặc sang ngày khác.',
  )
  const withoutDetails = new ApiRequestError(422, 'CUSTOMER_OVERLAPPING_RESERVATION', 'Overlap')
  assert.match(bookingError(withoutDetails, 'Fallback'), /120 phút/)
  assert.equal(overlappingReservationCode(withDetails), 'RB261229-AADQ2')
  assert.equal(overlappingReservationCode(withoutDetails), null)
  const detailed = bookingError(withDetails, 'Fallback', {
    startTime: '2026-12-29T18:00:00+07:00',
    endTime: '2026-12-29T20:00:00+07:00',
  })
  assert.match(detailed, /Lượt mới bạn chọn: 29\/12\/2026 18:00–20:00/)
  assert.match(detailed, /Đơn cũ đang giữ: RB261229-AADQ2 khung 29\/12\/2026 19:00–21:00/)
  assert.match(detailed, /từ 17:00 trở về trước cùng ngày/)
  const morningConflict = new ApiRequestError(422, 'CUSTOMER_OVERLAPPING_RESERVATION', 'Overlap', null, {
    details: {
      code: 'RB261229-MORN',
      startTime: '2026-12-29T11:00:00+07:00',
      endTime: '2026-12-29T13:00:00+07:00',
    },
  })
  assert.doesNotMatch(
    bookingError(morningConflict, 'Fallback', { startTime: '2026-12-29T10:00:00+07:00', endTime: '2026-12-29T12:00:00+07:00' }),
    /trở về trước cùng ngày/,
  )
  assert.match(
    bookingError(new ApiRequestError(422, 'ACTIVE_RESERVATION_LIMIT', 'Limit'), 'Fallback'),
    /tối đa 3 đơn/,
  )
})

test('formats specific Vietnamese field validation errors instead of generic messages', () => {
  const err = new ApiRequestError(400, 'VALIDATION_ERROR', 'Validation failed', null, {
    details: {
      contactPhone: 'Use a valid Vietnamese mobile number',
      'items[0].quantity': 'must be greater than or equal to 1',
    },
  })
  const fieldErrors = extractFieldErrors(err)
  assert.match(fieldErrors.contactPhone, /số di động Việt Nam/)
  assert.match(fieldErrors['items[0].quantity'], /lớn hơn hoặc bằng 1/)
  const message = bookingError(err, 'Fallback')
  assert.match(message, /Số điện thoại:/)
  assert.match(message, /Món thứ 1 \(số lượng\):/)
  assert.match(
    floorError(new ApiRequestError(400, 'VALIDATION_ERROR', 'bad', null, { details: { capacity: 'must be between 1 and 20' } }), 'Fallback'),
    /Sức chứa: giá trị hoặc độ dài phải từ 1 đến 20\./,
  )
  assert.match(
    menuError(new ApiRequestError(400, 'VALIDATION_ERROR', 'bad', null, { details: { nameVi: 'must not be blank' } }), 'Fallback'),
    /Tên món \(tiếng Việt\): không được để trống\./,
  )
})
