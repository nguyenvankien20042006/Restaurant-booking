import assert from 'node:assert/strict'
import { afterEach, test } from 'node:test'
import {
  deleteMenuCategory, deleteMenuItem, listAdminCategories, listAdminItems, listMenuCategories,
  listMenuItems, listStaffMenuItems, saveMenuCategory, saveMenuItem, updateMenuAvailability,
  updateMenuVisibility,
} from '../src/api/menuApi.ts'
import { ApiRequestError } from '../src/api/httpClient.ts'
import { endAuthSession, startAuthSession } from '../src/stores/authSession.ts'
import {
  applyPricePreset,
  canSelectMenuItem,
  countCartDishes,
  describeAllergens,
  describeMenuDish,
  detectPricePreset,
  menuError,
  readMenuCopy,
  toggleMenuCartItem,
} from '../src/utils/menu.ts'

const category = { name: 'Món chính', description: null, sortOrder: 1, active: true }
const item = {
  categoryId: 3, nameVi: 'Đậu phụ', nameEn: null, price: '45000.0001', imageUrl: null,
  spicyLevel: 0, servingSize: 1, vegetarian: true, allergensDeclared: true, allergens: ['SOY'],
}

function captureRequests(context) {
  startAuthSession({ token: 'test-token', tokenType: 'Bearer', expiresIn: 3600 })
  const requests = []
  context.mock.method(globalThis, 'fetch', async (url, options) => {
    const method = options.method ?? 'GET'
    requests.push({
      url, method, token: options.headers.get('Authorization'),
      body: options.body === undefined ? undefined : JSON.parse(options.body),
      signal: options.signal,
    })
    return method === 'DELETE' ? new Response(null, { status: 204 }) : Response.json([])
  })
  return requests
}

afterEach(() => endAuthSession())

test('trims menu copy on create and sends empty strings to clear it on edit', async (context) => {
  const requests = captureRequests(context)
  const data = new FormData()
  data.set('description', '  Đậu phụ  ')
  data.set('descriptionEn', ' Tofu ')
  data.set('tags', ' chay,am-bung ')
  await saveMenuItem({ ...item, ...readMenuCopy(data) })
  for (const field of ['description', 'descriptionEn', 'tags']) data.set(field, '   ')
  await saveMenuItem({ ...item, ...readMenuCopy(data) }, 7)

  assert.deepEqual(requests[0].body, { ...item, description: 'Đậu phụ', descriptionEn: 'Tofu', tags: 'chay,am-bung' })
  assert.deepEqual(requests[1].body, { ...item, description: '', descriptionEn: '', tags: '' })
})

test('sends public filters to the API without the signed-in user token', async (context) => {
  const requests = captureRequests(context)
  const { signal } = new AbortController()
  await listMenuCategories(signal)
  await listMenuItems({}, signal)
  await listMenuItems({
    categoryId: '3', keyword: ' Đậu & nấm ', minPrice: '0', maxPrice: '70000.50',
    vegetarian: true, excludeAllergens: ['MILK', 'PEANUT'],
  }, signal)

  assert.deepEqual(requests.map(({ token, signal: requestSignal }) => [token, requestSignal]),
    [[null, signal], [null, signal], [null, signal]])
  assert.equal(requests[0].url, '/api/v1/menu/categories')
  assert.equal(requests[1].url, '/api/v1/menu/items')
  const filteredUrl = new URL(requests[2].url, 'http://localhost')
  assert.equal(filteredUrl.pathname, '/api/v1/menu/items')
  assert.deepEqual(Object.fromEntries(filteredUrl.searchParams), {
    categoryId: '3', keyword: 'Đậu & nấm', minPrice: '0', maxPrice: '70000.50',
    vegetarian: 'true', excludeAllergens: 'MILK,PEANUT',
  })
})

test('uses separate staff availability and admin write contracts with authenticated requests', async (context) => {
  const requests = captureRequests(context)
  await listStaffMenuItems()
  await updateMenuAvailability(7, 'SOLD_OUT')
  await listAdminCategories()
  await saveMenuCategory(category)
  await saveMenuCategory({ ...category, active: false }, 3)
  await listAdminItems()
  await saveMenuItem(item)
  await saveMenuItem({ ...item, allergensDeclared: false, allergens: [] }, 7)
  await updateMenuVisibility(7, false)
  assert.equal(await deleteMenuItem(7), undefined)
  assert.equal(await deleteMenuCategory(3), undefined)

  assert.ok(requests.every(({ token }) => token === 'Bearer test-token'))
  assert.deepEqual(requests.map(({ url, method, body }) => [url, method, body]), [
    ['/api/v1/staff/menu/items', 'GET', undefined],
    ['/api/v1/staff/menu/items/7/availability', 'PATCH', { availability: 'SOLD_OUT' }],
    ['/api/v1/admin/menu/categories', 'GET', undefined],
    ['/api/v1/admin/menu/categories', 'POST', category],
    ['/api/v1/admin/menu/categories/3', 'PUT', { ...category, active: false }],
    ['/api/v1/admin/menu/items', 'GET', undefined],
    ['/api/v1/admin/menu/items', 'POST', item],
    ['/api/v1/admin/menu/items/7', 'PUT', { ...item, allergensDeclared: false, allergens: [] }],
    ['/api/v1/admin/menu/items/7/visibility', 'PATCH', { visible: false }],
    ['/api/v1/admin/menu/items/7', 'DELETE', undefined],
    ['/api/v1/admin/menu/categories/3', 'DELETE', undefined],
  ])
})

test('only visible, available and orderable dishes can be selected', () => {
  const available = { visible: true, availability: 'AVAILABLE', orderable: true }
  assert.equal(canSelectMenuItem(available), true)
  assert.equal(canSelectMenuItem({ ...available, availability: 'SOLD_OUT' }), false)
  assert.equal(canSelectMenuItem({ ...available, orderable: false }), false)
  assert.equal(canSelectMenuItem({ ...available, visible: false }), false)
})

test('maps backend menu error codes to Vietnamese guidance', () => {
  assert.match(menuError(new ApiRequestError(409, 'MENU_CATEGORY_NOT_EMPTY', ''), 'fallback'), /Danh mục còn món/)
  assert.match(menuError(new ApiRequestError(409, 'MENU_CATEGORY_NAME_EXISTS', ''), 'fallback'), /Tên danh mục/)
  assert.match(menuError(new ApiRequestError(409, 'MENU_ITEM_NAME_EXISTS', ''), 'fallback'), /Tên món tiếng Việt/)
  assert.match(menuError(new ApiRequestError(403, 'ACCESS_DENIED', ''), 'fallback'), /không có quyền/)
  assert.equal(menuError(new Error('network'), 'fallback'), 'fallback')
})

test('shows how long to wait when the menu API returns 429 with Retry-After', async (context) => {
  context.mock.method(globalThis, 'fetch', async () => Response.json({ code: 'RATE_LIMITED' }, {
    status: 429,
    headers: { 'Retry-After': '30' },
  }))

  await assert.rejects(listMenuItems(), (error) => {
    assert.equal(menuError(error, 'fallback'), 'Quá nhiều yêu cầu. Vui lòng thử lại sau 30 giây.')
    return true
  })
  assert.equal(menuError(new ApiRequestError(429, 'RATE_LIMITED', ''), 'fallback'),
    'Quá nhiều yêu cầu. Vui lòng thử lại sau.')
})

test('detects and applies price range presets cleanly', () => {
  assert.equal(detectPricePreset(), 'all')
  assert.equal(detectPricePreset(undefined, '49999'), 'under_50k')
  assert.equal(detectPricePreset('50000', '150000'), '50k_to_150k')
  assert.equal(detectPricePreset('150001'), 'over_150k')
  assert.equal(detectPricePreset('25000', '80000'), 'custom')

  const mid = applyPricePreset({ keyword: 'phở', minPrice: '1000', maxPrice: '2000' }, '50k_to_150k')
  assert.deepEqual(mid, { keyword: 'phở', minPrice: '50000', maxPrice: '150000' })
  assert.deepEqual(applyPricePreset(mid, 'all'), { keyword: 'phở' })
})

test('formats dish subtitle and allergen summary cleanly', () => {
  assert.equal(
    describeMenuDish({ nameEn: 'Hoi An Chicken Rice', servingSize: 2, spicyLevel: 1 }),
    'Hoi An Chicken Rice · Khẩu phần 2 người · Độ cay 1/5',
  )
  assert.equal(describeMenuDish({ nameEn: null, servingSize: 1, spicyLevel: 0 }), 'Khẩu phần 1 người')
  assert.equal(
    describeAllergens({ allergensDeclared: true, allergens: ['SHELLFISH', 'PEANUT'] }),
    'Chứa: Giáp xác và nhuyễn thể, Đậu phộng',
  )
  assert.equal(describeAllergens({ allergensDeclared: false, allergens: null }), 'Chưa khai báo chất dị ứng')
  assert.equal(describeAllergens({ allergensDeclared: true, allergens: [] }), null)
})

test('toggles menu items into the booking cart while enforcing availability and max size', () => {
  const dish = {
    id: 12, categoryId: 1, nameVi: 'Cơm gà Hội An', nameEn: null,
    price: 85000, priceExact: '85000', imageUrl: null,
    spicyLevel: 0, servingSize: 1, vegetarian: false,
    allergensDeclared: true, allergens: [], availability: 'AVAILABLE', visible: true, orderable: true,
  }
  const added = toggleMenuCartItem([], dish)
  assert.equal(added.added, true)
  assert.deepEqual(added.items, [{ menuItemId: 12, name: 'Cơm gà Hội An', quantity: 1, expectedUnitPrice: '85000' }])
  assert.equal(countCartDishes(added.items), 1)

  const removed = toggleMenuCartItem(added.items, dish)
  assert.equal(removed.added, false)
  assert.deepEqual(removed.items, [])

  const soldOut = toggleMenuCartItem([], { ...dish, availability: 'SOLD_OUT' })
  assert.equal(soldOut.added, false)
  assert.match(soldOut.error ?? '', /không thể đặt trước/)

  const capped = toggleMenuCartItem(added.items, { ...dish, id: 99 }, 1)
  assert.equal(capped.added, false)
  assert.match(capped.error ?? '', /Tối đa 1 món/)
})
