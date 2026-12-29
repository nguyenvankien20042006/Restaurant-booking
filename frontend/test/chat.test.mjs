import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ApiRequestError } from '../src/api/httpClient.ts'
import { alternativeSlots, chatFailure, clearStoredChat, draftSelection, readStoredChat, saveStoredChat, welcomePrompts, dishPresentation, receptionLinks, canConfirmDraft, changeQuantity, chatCart, chatPrefill, confirmationAttempt, invalidateSelection, remainingSeconds } from '../src/utils/chat.ts'
import { confirmChatDraft, deleteChatSession, sendChatMessage } from '../src/api/chatApi.ts'
import { endAuthSession, startAuthSession } from '../src/stores/authSession.ts'
import { clearBookingProgress, readBookingProgress, saveBookingProgress } from '../src/utils/bookingCart.ts'
import { formatVnd } from '../src/utils/format.ts'

test('booking progress restores valid step/prefill within 30 minutes and clears cleanly', () => {
  const store = new Map()
  const prevWindow = globalThis.window
  globalThis.window = {
    sessionStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => { store.set(k, String(v)) },
      removeItem: (k) => { store.delete(k) },
    },
  }
  try {
    const t0 = Date.parse('2026-12-28T10:00:00Z')
    saveBookingProgress({
      step: 3,
      search: { date: '2026-12-29', time: '19:00', partySize: 4 },
      prefill: { areaId: 2 },
      result: { tables: [] },
      choice: { startTime: '2026-12-29T19:00:00+07:00', endTime: '2026-12-29T21:00:00+07:00', table: { id: 1, code: 'SV-01', capacity: 4, areaId: 2, areaName: 'Sân vườn' } },
    }, t0)
    assert.equal(readBookingProgress(t0 + 10 * 60_000)?.step, 3)
    assert.equal(readBookingProgress(t0 + 10 * 60_000)?.search?.time, '19:00')
    assert.equal(readBookingProgress(t0 + 31 * 60_000), null)
    saveBookingProgress({ step: 3, search: null, prefill: { date: '2026-12-29' }, result: null, choice: null }, t0)
    assert.equal(readBookingProgress(t0)?.step, 0)
    assert.equal(readBookingProgress(t0)?.prefill?.date, '2026-12-29')
    clearBookingProgress()
    assert.equal(readBookingProgress(t0), null)
  } finally {
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
  }
})

test('stored chat persists across navigation within 30 minutes and clears explicitly', () => {
  const store = new Map()
  const prevWindow = globalThis.window
  globalThis.window = {
    sessionStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem: (k, v) => { store.set(k, String(v)) },
      removeItem: (k) => { store.delete(k) },
    },
  }
  try {
    const t0 = Date.parse('2026-12-28T10:00:00Z')
    const turn = { message: 'Gợi ý món', response: { sessionId: 's-1', language: 'vi', reply: 'OK', cards: [] } }
    saveStoredChat('42', { sessionId: 's-1', turns: [turn], language: 'vi' }, t0)
    assert.equal(readStoredChat('42', t0 + 29 * 60_000)?.sessionId, 's-1')
    assert.equal(readStoredChat('99', t0), null)
    assert.equal(readStoredChat('42', t0 + 31 * 60_000), null)
    saveStoredChat('42', { sessionId: 's-1', turns: [turn], language: 'en' }, t0)
    clearStoredChat('42')
    assert.equal(readStoredChat('42', t0), null)
  } finally {
    if (prevWindow === undefined) delete globalThis.window
    else globalThis.window = prevWindow
  }
})

test('welcome prompts follow restaurant time at the meal boundaries', () => {
  const suggestions = (time, en = false) => welcomePrompts(en, new Date('2026-12-28T' + time + ':00Z'))
  assert.deepEqual(suggestions('03:59').meal, ['Món nước', 'Gợi ý ăn sáng'])
  assert.deepEqual(suggestions('04:00').meal, ['Món cơm', 'Đồ uống giải nhiệt'])
  assert.deepEqual(suggestions('09:59', true).meal, ['Rice dishes', 'Refreshing drinks'])
  assert.deepEqual(suggestions('10:00').meal, ['Combo 4 người', 'Tìm bàn tối nay'])
  assert.deepEqual(suggestions('16:59', true).meal, ['Combo for 4', 'Find a table tonight'])
  assert.deepEqual(suggestions('17:00', true).meal, ['Noodle soups', 'Breakfast ideas'])
  assert.deepEqual(suggestions('10:00').shortcuts, ['Thực đơn', 'Đơn của tôi'])
  assert.deepEqual(suggestions('04:00', true).shortcuts, ['Menu', 'My reservations'])
})

test('recovery distinguishes session expiry, transport failures and both Retry-After formats', () => {
  const now = Date.parse('2026-12-28T08:00:00Z')
  const failure = (status, code, header) => chatFailure(new ApiRequestError(status, code, 'raw details', header), false, now)
  assert.equal(failure(404, 'CHAT_SESSION_NOT_FOUND').kind, 'expired')
  assert.equal(failure(404, 'DRAFT_NOT_FOUND').kind, 'invalid')
  assert.equal(failure(503, 'UNAVAILABLE').kind, 'retry')
  assert.equal(chatFailure(new TypeError('offline'), true).kind, 'retry')
  assert.equal(failure(429, 'RATE_LIMITED', '15').until, now + 15000)
  assert.equal(failure(429, 'RATE_LIMITED', 'Mon, 28 Dec 2026 08:01:00 GMT').until, now + 60000)
  assert.equal(failure(429, 'RATE_LIMITED', 'bad').until, now)
  assert.equal(failure(429, 'RATE_LIMITED').until, now)
  assert.doesNotMatch(failure(500, 'ERROR').message, /raw details/)
})

test('alternative slots and tables preserve local date and party via messages only', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === '/api/v1/chat/csrf') return Response.json({ token: 'masked' })
    requests.push({ url, body: JSON.parse(init.body), headers: init.headers })
    return Response.json({})
  })
  const slot = { areaId: 9, startTime: '2026-12-29T19:30:00+07:00' }
  assert.deepEqual(alternativeSlots({ alternativeSlots: [slot] }), [slot])
  assert.deepEqual(alternativeSlots({ alternatives: [slot] }), [slot])
  const shift = draftSelection(slot.startTime, 4, slot.areaId, false)
  const table = draftSelection(slot.startTime, 4, slot.areaId, true, { id: 12, code: 'SV-04' })
  await sendChatMessage(shift.message, 'session', shift.options)
  await sendChatMessage(table.message, 'session', table.options)
  assert.deepEqual(requests[0].body, { sessionId: 'session', areaId: 9, message: '2026-12-29 19:30 · 4 khách' })
  assert.deepEqual(requests[1].body, { sessionId: 'session', areaId: 9, tableId: 12, message: 'Table SV-04 · 2026-12-29 19:30 · 4 guests' })
  for (const request of requests) {
    assert.equal(request.url, '/api/v1/chat/messages')
    assert.equal(request.headers.has('Idempotency-Key'), false)
  }
})

test('chat thumbnails use Vietnamese names in both locales and badges reflect DB fields', () => {
  const vi = dishPresentation({ name: 'Cơm gà Hội An', orderCount: 0 }, false)
  const en = dishPresentation({ name: 'Hoi An Chicken Rice', nameVi: 'Cơm gà Hội An', spicyLevel: 1 }, true)
  assert.equal(vi.image, '/images/com_ga_hoi_an.jpg')
  assert.equal(en.image, vi.image)
  assert.deepEqual(vi.badges, [])
  assert.deepEqual(en.badges.map(b => b.label), ['Mild'])
  const spicy = dishPresentation({ name: 'Test', vegetarian: true, spicyLevel: 2, orderCount: 3 }, false)
  assert.deepEqual(spicy.badges.map(b => b.label), ['Bán chạy', 'Chay', 'Cay'])
  assert.equal(spicy.image, null)
  assert.equal(dishPresentation({ name: 'Test', spicyLevel: 1 }, false).badges[0].label, 'Ít cay')
})

test('chat distinguishes low counts from best sellers in both languages', () => {
  for (const [count, vi, en] of [[1, 'Đã đặt 1', 'Ordered 1'], [2, 'Đã đặt 2', 'Ordered 2'],
    [3, 'Bán chạy', 'Best seller'], [12, 'Bán chạy', 'Best seller']]) {
    const card = { name: 'Test', orderCount: count }
    assert.deepEqual(dishPresentation(card, false).badges.map(b => b.label), [vi])
    assert.deepEqual(dishPresentation(card, true).badges.map(b => b.label), [en])
  }
})

test('only official handoff contacts become links', () => {
  const handoffInfo = { hotline: '(024) 3826-0000', email: 'staff@example.org' }
  assert.deepEqual(receptionLinks({ handoffInfo }), [])
  assert.deepEqual(receptionLinks({ handoffToStaff: true, reply: 'fake@example.org 0900000000' }), [])
  assert.deepEqual(receptionLinks({ handoffToStaff: true, handoffInfo }).map(link => link.href),
    ['tel:02438260000', 'mailto:staff@example.org'])
})

const dish = { menuItemId: 3, name: 'Cơm gà', quantity: 2, unitPrice: 85000.125 }

test('cart updates submit only IDs and quantities and support explicit removal', () => {
  const added = changeQuantity([], dish, 2)
  assert.deepEqual(added, [{ menuItemId: 3, quantity: 2 }])
  assert.deepEqual(changeQuantity([dish], dish, 0), [])
  assert.deepEqual(changeQuantity([dish], dish, 4), [{ menuItemId: 3, quantity: 4 }])
  assert.equal(chatCart([dish])[0].expectedUnitPrice, '85000.125')
  assert.match(formatVnd(dish.unitPrice), / VND$/)
})

test('expiry and handoff use the actual draft time in the restaurant zone', () => {
  const expires = '2026-12-25T17:10:00Z'
  assert.equal(remainingSeconds(expires, Date.parse(expires) - 600000), 600)
  assert.equal(remainingSeconds(expires, Date.parse(expires)), 0)
  assert.equal(remainingSeconds('bad', 0), 0)
  assert.deepEqual(chatPrefill({ draft: { startTime: '2026-12-26T19:30:00+07:00', table: { areaId: 2 }, partySize: 4 } }),
    { date: '2026-12-26', time: '19:30', areaId: 2, partySize: 4 })
  assert.equal(chatPrefill({ bookingForm: { time: '18:00:00' } }).time, '18:00')
})

test('only actionable drafts can be confirmed and changed allergens cannot be copied to the form', () => {
  const response = { draft: { items: [dish] }, cart: [dish], cards: [dish], actions: ['CONFIRM_DRAFT'],
    bookingForm: { time: '18:30:00' } }
  assert.equal(canConfirmDraft(response), true)
  assert.equal(canConfirmDraft({ ...response, handoffToStaff: true }), false)
  assert.equal(canConfirmDraft({ ...response, actions: [] }), false)
  const changed = invalidateSelection(response)
  assert.equal(canConfirmDraft(changed), false)
  assert.deepEqual(changed.cart, [])
  assert.equal(chatPrefill(changed).time, '18:30')
})

test('confirmation blocks concurrent clicks and reuses the UUID after timeout only for the same draft', async () => {
  const submit = confirmationAttempt()
  const keys = []
  const send = async (id, key) => { keys.push(key); return id }
  const first = submit('one', async (_, key) => { keys.push(key); throw new Error('timeout') })
  assert.equal(await submit('one', send), undefined)
  await assert.rejects(first, /timeout/)
  await submit('one', send)
  await submit('two', send)
  assert.equal(keys.length, 3)
  assert.equal(keys[0], keys[1])
  assert.notEqual(keys[1], keys[2])
  assert.match(keys[0], /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab]/)
})

test('guest and signed-in chat use fresh CSRF headers without replacing the Bearer token', async t => {
  const writes = []
  let issued = 0
  t.after(() => endAuthSession())
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === '/api/v1/chat/csrf') {
      assert.equal(init.cache, 'no-store')
      return Response.json({ token: 'masked-' + ++issued })
    }
    writes.push([init.method, init.headers.get('Authorization'), init.headers.get('X-XSRF-TOKEN')])
    return init.method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json({})
  })
  await sendChatMessage('Hello', null)
  startAuthSession({ token: 'customer', expiresIn: 600, user: { id: 1 } })
  await sendChatMessage('Continue', 'session')
  await deleteChatSession('session')
  assert.deepEqual(writes, [
    ['POST', null, 'masked-1'],
    ['POST', 'Bearer customer', 'masked-2'],
    ['DELETE', 'Bearer customer', 'masked-3'],
  ])
})

test('a login while fetching the token cannot send the pending guest message as the customer', async t => {
  t.after(() => endAuthSession())
  t.mock.method(globalThis, 'fetch', async url => {
    assert.equal(url, '/api/v1/chat/csrf')
    startAuthSession({ token: 'customer', expiresIn: 600, user: { id: 1 } })
    return Response.json({ token: 'masked' })
  })
  await assert.rejects(sendChatMessage('Hello', null), /context changed/)
})

test('only CSRF rejection triggers one refresh and retry, never a generic denial or transport failure', async t => {
  let issued = 0
  let failure = 'CSRF_INVALID'
  const tokens = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === '/api/v1/chat/csrf') return Response.json({ token: 'token-' + ++issued })
    tokens.push(init.headers.get('X-XSRF-TOKEN'))
    if (failure === 'network') throw new TypeError('offline')
    if (tokens.length === 2) return Response.json({ sessionId: 'ok' })
    return Response.json({ code: failure }, { status: 403 })
  })
  assert.equal((await sendChatMessage('Hi', null)).sessionId, 'ok')
  assert.deepEqual(tokens, ['token-1', 'token-2'])
  await assert.rejects(deleteChatSession('session'), { code: 'CSRF_INVALID' })
  assert.equal(tokens.length, 4)
  failure = 'ACCESS_DENIED'
  await assert.rejects(deleteChatSession('session'), { code: 'ACCESS_DENIED' })
  failure = 'network'
  await assert.rejects(sendChatMessage('Hi', null), /offline/)
  assert.equal(tokens.length, 6)
})

test('messages never confirm bookings and the explicit confirm request carries a separate key', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    if (url === '/api/v1/chat/csrf') return Response.json({ token: 'masked' })
    calls.push({ url, init })
    return Response.json({})
  })
  await sendChatMessage('Confirm', 'session', { language: 'en', items: [] })
  assert.equal(calls[0].url, '/api/v1/chat/messages')
  assert.deepEqual(JSON.parse(calls[0].init.body), { language: 'en', items: [], message: 'Confirm', sessionId: 'session' })
  await confirmChatDraft('abc', 'same-key')
  assert.equal(calls[1].url, '/api/v1/chat/drafts/abc/confirm')
  assert.equal(calls[1].init.headers.get('Idempotency-Key'), 'same-key')
  assert.equal(calls[1].init.headers.has('X-XSRF-TOKEN'), false)
  assert.equal(calls[1].init.method, 'POST')
  assert.equal(calls[1].init.body, undefined)
})
