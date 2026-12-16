import type { MenuAllergen, MenuAvailability, MenuCategory, MenuItem } from '../types/api.ts'
import { requestJson } from './httpClient.ts'

export type MenuFilters = {
  keyword?: string
  categoryId?: string
  minPrice?: string
  maxPrice?: string
  vegetarian?: boolean
  excludeAllergens?: MenuAllergen[]
}

export type CategoryWrite = Omit<MenuCategory, 'id'>
export type ItemWrite = Omit<MenuItem, 'id' | 'orderable' | 'availability' | 'visible' | 'price' | 'priceExact'> & { price: string }

const publicMenu = '/api/v1/menu'
const staffItems = '/api/v1/staff/menu/items'
const adminMenu = '/api/v1/admin/menu'
const adminCategories = `${adminMenu}/categories`
const adminItems = `${adminMenu}/items`

export function listMenuCategories(signal?: AbortSignal) {
  return requestJson<MenuCategory[]>(`${publicMenu}/categories`, { signal, auth: false })
}

export function listMenuItems(filters: MenuFilters = {}, signal?: AbortSignal) {
  const params = new URLSearchParams()
  const { keyword, categoryId, minPrice, maxPrice, vegetarian, excludeAllergens } = filters
  if (keyword?.trim()) params.set('keyword', keyword.trim())
  if (categoryId) params.set('categoryId', categoryId)
  if (minPrice) params.set('minPrice', minPrice)
  if (maxPrice) params.set('maxPrice', maxPrice)
  if (vegetarian) params.set('vegetarian', 'true')
  if (excludeAllergens?.length) params.set('excludeAllergens', excludeAllergens.join(','))
  return requestJson<MenuItem[]>(`${publicMenu}/items${params.size ? `?${params}` : ''}`, { signal, auth: false })
}

export function listStaffMenuItems(signal?: AbortSignal) {
  return requestJson<MenuItem[]>(staffItems, { signal })
}

function writeMenu<T>(url: string, method: 'POST' | 'PUT' | 'PATCH', data: object) {
  return requestJson<T>(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  })
}

export function updateMenuAvailability(id: number, availability: MenuAvailability) {
  return writeMenu<MenuItem>(`${staffItems}/${id}/availability`, 'PATCH', { availability })
}

export function listAdminCategories(signal?: AbortSignal) {
  return requestJson<MenuCategory[]>(adminCategories, { signal })
}

export function listAdminItems(signal?: AbortSignal) {
  return requestJson<MenuItem[]>(adminItems, { signal })
}

export function saveMenuCategory(data: CategoryWrite, id?: number) {
  return id === undefined
    ? writeMenu<MenuCategory>(adminCategories, 'POST', data)
    : writeMenu<MenuCategory>(`${adminCategories}/${id}`, 'PUT', data)
}

export function saveMenuItem(data: ItemWrite, id?: number) {
  return id === undefined
    ? writeMenu<MenuItem>(adminItems, 'POST', data)
    : writeMenu<MenuItem>(`${adminItems}/${id}`, 'PUT', data)
}

export function updateMenuVisibility(id: number, visible: boolean) {
  return writeMenu<MenuItem>(`${adminItems}/${id}/visibility`, 'PATCH', { visible })
}

export function deleteMenuCategory(id: number) {
  return requestJson<void>(`${adminCategories}/${id}`, { method: 'DELETE' })
}

export function deleteMenuItem(id: number) {
  return requestJson<void>(`${adminItems}/${id}`, { method: 'DELETE' })
}
