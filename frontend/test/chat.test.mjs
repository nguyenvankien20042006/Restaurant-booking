import { test } from 'node:test'
import assert from 'node:assert/strict'
import { canConfirmDraft, changeQuantity, chatCart, chatPrefill, confirmationAttempt, invalidateSelection, remainingSeconds } from '../src/utils/chat.ts'
import { confirmChatDraft, sendChatMessage } from '../src/api/chatApi.ts'
import { formatVnd } from '../src/utils/format.ts'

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

test('messages never confirm bookings and the explicit confirm request carries a separate key', async t => {
  const calls = []
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    calls.push({ url, init })
    return Response.json({})
  })
  await sendChatMessage('Confirm', 'session', { language: 'en', items: [] })
  assert.equal(calls[0].url, '/api/v1/chat/messages')
  assert.deepEqual(JSON.parse(calls[0].init.body), { language: 'en', items: [], message: 'Confirm', sessionId: 'session' })
  await confirmChatDraft('abc', 'same-key')
  assert.equal(calls[1].url, '/api/v1/chat/drafts/abc/confirm')
  assert.equal(calls[1].init.headers.get('Idempotency-Key'), 'same-key')
  assert.equal(calls[1].init.method, 'POST')
  assert.equal(calls[1].init.body, undefined)
})
