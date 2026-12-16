import { ApiRequestError } from '../api/httpClient.ts'
import type { MenuAllergen, MenuAvailability, MenuItem } from '../types/api.ts'
import { rateLimitMessage } from './httpErrors.ts'

export const allergenLabels: Record<MenuAllergen, string> = {
  GLUTEN: 'Gluten',
  PEANUT: 'Đậu phộng',
  TREE_NUT: 'Hạt cây',
  SHELLFISH: 'Giáp xác và nhuyễn thể',
  FISH: 'Cá',
  EGG: 'Trứng',
  MILK: 'Sữa',
  SOY: 'Đậu nành',
  SESAME: 'Mè',
}

export const availabilityLabels: Record<MenuAvailability, string> = {
  AVAILABLE: 'Còn món',
  SOLD_OUT: 'Hết món',
}

export function canSelectMenuItem(item: MenuItem) {
  return item.visible && item.orderable && item.availability === 'AVAILABLE'
}

const menuErrors: Record<string, string> = {
  MENU_CATEGORY_NOT_EMPTY: 'Danh mục còn món. Hãy chuyển hoặc xóa các món đó trước.',
  MENU_CATEGORY_NAME_EXISTS: 'Tên danh mục đã tồn tại.',
  MENU_ITEM_NAME_EXISTS: 'Tên món tiếng Việt đã tồn tại trong danh mục này.',
  RESOURCE_NOT_FOUND: 'Mục này không còn tồn tại. Hãy tải lại danh sách.',
  ACCESS_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  VALIDATION_ERROR: 'Vui lòng kiểm tra lại các trường đã nhập.',
}

export function menuError(cause: unknown, fallback: string) {
  if (!(cause instanceof ApiRequestError)) return fallback
  return rateLimitMessage(cause) ?? menuErrors[cause.code] ?? fallback
}
