import { ApiRequestError } from '../api/httpClient.ts'
import type { MenuFilters } from '../api/menuApi.ts'
import type { MenuAllergen, MenuAvailability, MenuItem } from '../types/api.ts'
import type { BookingItem } from './booking.ts'
import { rateLimitMessage, validationDetailsMessage } from './httpErrors.ts'

export type PriceRangePreset = 'all' | 'under_50k' | '50k_to_150k' | 'over_150k' | 'custom'

export const priceRangePresets: Array<{
  value: Exclude<PriceRangePreset, 'custom'>
  label: string
  minPrice?: string
  maxPrice?: string
}> = [
  { value: 'all', label: 'Mọi mức giá' },
  { value: 'under_50k', label: 'Dưới 50.000', maxPrice: '49999' },
  { value: '50k_to_150k', label: '50.000 – 150.000', minPrice: '50000', maxPrice: '150000' },
  { value: 'over_150k', label: 'Trên 150.000', minPrice: '150001' },
]

export function detectPricePreset(minPrice?: string, maxPrice?: string): PriceRangePreset {
  const min = minPrice?.trim() || undefined
  const max = maxPrice?.trim() || undefined
  const match = priceRangePresets.find((preset) => preset.minPrice === min && preset.maxPrice === max)
  return match ? match.value : 'custom'
}

export function applyPricePreset(filters: MenuFilters, preset: PriceRangePreset): MenuFilters {
  if (preset === 'custom') return filters
  const match = priceRangePresets.find((item) => item.value === preset)
  const { minPrice: _min, maxPrice: _max, ...rest } = filters
  return {
    ...rest,
    ...(match?.minPrice ? { minPrice: match.minPrice } : {}),
    ...(match?.maxPrice ? { maxPrice: match.maxPrice } : {}),
  }
}

export function describeMenuDish(item: Pick<MenuItem, 'nameEn' | 'servingSize' | 'spicyLevel'>) {
  const parts: string[] = []
  if (item.nameEn?.trim()) parts.push(item.nameEn.trim())
  if (item.servingSize > 0) parts.push(`Khẩu phần ${item.servingSize} người`)
  if (item.spicyLevel > 0) parts.push(`Độ cay ${item.spicyLevel}/5`)
  return parts.join(' · ')
}

export function describeAllergens(item: Pick<MenuItem, 'allergensDeclared' | 'allergens'>) {
  if (!item.allergensDeclared) return 'Chưa khai báo chất dị ứng'
  if (!item.allergens?.length) return null
  return `Chứa: ${item.allergens.map((allergen) => allergenLabels[allergen] ?? allergen).join(', ')}`
}

export function toggleMenuCartItem(
  cart: BookingItem[],
  item: MenuItem,
  maxItems = 30,
): { items: BookingItem[]; added: boolean; error?: string } {
  if (cart.some((entry) => entry.menuItemId === item.id)) {
    return {
      items: cart.filter((entry) => entry.menuItemId !== item.id),
      added: false,
    }
  }
  if (!canSelectMenuItem(item)) {
    return {
      items: cart,
      added: false,
      error: 'Món này hiện không thể đặt trước.',
    }
  }
  if (cart.length >= maxItems) {
    return {
      items: cart,
      added: false,
      error: `Tối đa ${maxItems} món trong một đơn đặt bàn.`,
    }
  }
  return {
    items: [
      ...cart,
      {
        menuItemId: item.id,
        name: item.nameVi,
        quantity: 1,
        expectedUnitPrice: String(item.priceExact ?? item.price),
      },
    ],
    added: true,
  }
}

export function countCartDishes(cart: BookingItem[]) {
  return cart.reduce((sum, entry) => sum + entry.quantity, 0)
}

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
  if (cause.code === 'VALIDATION_ERROR') {
    return validationDetailsMessage(cause) ?? menuErrors.VALIDATION_ERROR
  }
  return rateLimitMessage(cause) ?? menuErrors[cause.code] ?? fallback
}

export function readMenuCopy(data: FormData) {
  return {
    description: String(data.get('description') ?? '').trim(),
    descriptionEn: String(data.get('descriptionEn') ?? '').trim(),
    tags: String(data.get('tags') ?? '').trim(),
  }
}
