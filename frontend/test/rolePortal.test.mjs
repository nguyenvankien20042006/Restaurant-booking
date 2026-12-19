import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getRolePortalCards, resolveRoleLinkTarget } from '../src/utils/rolePortal.ts'

test('builds three role portal cards with exact routes for Khách hàng, Lễ tân and Quản lý', () => {
  const cards = getRolePortalCards()
  assert.deepEqual(cards.map((card) => card.key), ['CUSTOMER', 'RECEPTIONIST', 'ADMIN'])
  assert.equal(cards[0].title, 'Khách hàng')
  assert.equal(cards[1].title, 'Lễ tân')
  assert.equal(cards[2].title, 'Quản lý')
  assert.ok(cards[0].links.some((link) => link.to === '/menu'))
  assert.ok(cards[0].links.some((link) => link.to === '/booking'))
  assert.ok(cards[1].links.some((link) => link.to === '/staff/check-in'))
  assert.ok(cards[2].links.some((link) => link.to === '/admin/floor'))
})

test('routes unauthenticated users to /login with target path preserved for protected links', () => {
  const cards = getRolePortalCards()
  const customerMenu = cards[0].links.find((link) => link.to === '/menu')
  const customerOrders = cards[0].links.find((link) => link.to === '/reservations')
  const staffOrders = cards[1].primaryCta
  const adminMenu = cards[2].links.find((link) => link.to === '/admin/menu')

  assert.deepEqual(resolveRoleLinkTarget(customerMenu, undefined), { to: '/menu' })
  assert.deepEqual(resolveRoleLinkTarget(customerOrders, undefined), { to: '/login', state: { from: '/reservations' } })
  assert.deepEqual(resolveRoleLinkTarget(staffOrders, undefined), { to: '/login', state: { from: '/staff' } })
  assert.deepEqual(resolveRoleLinkTarget(adminMenu, undefined), { to: '/login', state: { from: '/admin/menu' } })
})

test('allows direct navigation when the signed-in role permits the target route', () => {
  const cards = getRolePortalCards('ADMIN')
  const staffOrders = cards[1].primaryCta
  const adminMenu = cards[2].links.find((link) => link.to === '/admin/menu')
  const customerOrders = cards[0].links.find((link) => link.to === '/reservations')

  assert.deepEqual(resolveRoleLinkTarget(staffOrders, 'RECEPTIONIST'), { to: '/staff' })
  assert.deepEqual(resolveRoleLinkTarget(staffOrders, 'ADMIN'), { to: '/staff' })
  assert.deepEqual(resolveRoleLinkTarget(adminMenu, 'ADMIN'), { to: '/admin/menu' })
  assert.deepEqual(resolveRoleLinkTarget(customerOrders, 'CUSTOMER'), { to: '/reservations' })
  assert.deepEqual(resolveRoleLinkTarget(adminMenu, 'CUSTOMER'), { to: '/login', state: { from: '/admin/menu' } })
})
