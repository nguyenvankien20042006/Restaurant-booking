import type { AvailableTable, BookingSearch, ReservationItemsWrite, ReservationStatus, ReservationWrite } from '../api/bookingApi.ts'
import { ApiRequestError } from '../api/httpClient.ts'
import { formatDateTimeVi } from './format.ts'
import { rateLimitMessage } from './httpErrors.ts'

export const restaurantZone = 'Asia/Ho_Chi_Minh'

export const reservationStatuses: Record<ReservationStatus, string> = {
  PENDING: 'Chờ duyệt',
  CONFIRMED: 'Đã xác nhận',
  CHECKED_IN: 'Đã nhận bàn',
  COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy',
  NO_SHOW: 'Không đến',
}

const bookingErrors: Record<string, string> = {
  VALIDATION_ERROR: 'Vui lòng kiểm tra lại dữ liệu đã nhập.',
  BOOKING_LEAD_TIME_VIOLATION: 'Vui lòng chọn giờ đến cách thời điểm đặt ít nhất 120 phút.',
  BOOKING_TOO_FAR_AHEAD: 'Bạn có thể đặt bàn trong vòng 30 ngày tới.',
  OUTSIDE_OPENING_HOURS: 'Vui lòng chọn giờ đến từ 10:00 đến 20:00.',
  INVALID_TIME_STEP: 'Vui lòng chọn giờ đến theo các khung cách nhau 30 phút.',
  TABLE_NOT_AVAILABLE: 'Bàn đã chọn không còn phù hợp. Vui lòng tìm bàn khác.',
  TABLE_ALREADY_BOOKED: 'Bàn đã có đơn trùng giờ. Vui lòng tìm bàn khác.',
  CUSTOMER_OVERLAPPING_RESERVATION: 'Bạn đã có đơn đặt bàn trùng khung giờ (mỗi lượt giữ 120 phút). Vui lòng chọn giờ cách đơn cũ ít nhất 2 tiếng hoặc sang ngày khác.',
  ACTIVE_RESERVATION_LIMIT: 'Bạn đã có tối đa số đơn đặt bàn sắp tới.',
  MENU_ITEM_SOLD_OUT: 'Có món đã hết. Vui lòng quay lại để chọn món.',
  MENU_ITEM_UNAVAILABLE: 'Có món không còn phục vụ. Vui lòng quay lại để chọn món.',
  PRICE_CHANGED: 'Giá món đã thay đổi. Vui lòng kiểm tra lại danh sách món và tạm tính.',
  INVALID_STATUS_TRANSITION: 'Trạng thái hiện tại của đơn không cho phép thao tác này.',
  ITEMS_EDIT_DEADLINE_PASSED: 'Đã qua hạn sửa món. Bạn có thể sửa món trước giờ đến ít nhất 120 phút.',
  CANCEL_DEADLINE_PASSED: 'Đã qua hạn tự hủy. Vui lòng liên hệ nhà hàng để được hỗ trợ.',
  CHECKIN_WINDOW_EXPIRED: 'Chưa đến giờ check-in hoặc đã hết hạn giữ bàn.',
  TABLE_IN_SERVICE: 'Bàn đích vẫn đang phục vụ khách. Vui lòng chọn bàn khác.',
  CONCURRENT_MODIFICATION: 'Đơn đang được cập nhật. Vui lòng thử lại.',
  IDEMPOTENCY_KEY_REUSED: 'Thông tin đặt bàn đã thay đổi. Vui lòng kiểm tra lại trước khi gửi.',
  RESERVATION_NOT_FOUND: 'Không tìm thấy đơn đặt bàn.',
  ACCESS_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  AUTH_REQUIRED: 'Vui lòng đăng nhập để tiếp tục.',
  AUTH_TOKEN_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  ACCOUNT_LOCKED: 'Tài khoản đang bị khóa. Hãy liên hệ quản trị viên.',
}

export function bookingError(cause: unknown, fallback: string) {
  if (!(cause instanceof ApiRequestError)) return fallback
  const details = cause.payload?.details
  if (details?.reason === 'APPROVAL_DEADLINE_PASSED') return 'Đơn đã qua hạn duyệt.'
  if (
    cause.code === 'CUSTOMER_OVERLAPPING_RESERVATION'
    && typeof details?.code === 'string'
    && typeof details?.startTime === 'string'
    && typeof details?.endTime === 'string'
  ) {
    const start = bookingDateTime(details.startTime)
    const end = bookingDateTime(details.endTime)
    const sameDay = start.slice(0, 10) === end.slice(0, 10)
    const window = sameDay ? `${start}–${end.slice(11)}` : `${start} – ${end}`
    return `Bạn đã có đơn ${details.code} khung ${window} (mỗi lượt giữ 120 phút). Vui lòng chọn giờ cách đơn cũ ít nhất 2 tiếng hoặc sang ngày khác.`
  }
  return rateLimitMessage(cause) ?? bookingErrors[cause.code] ?? fallback
}

export type BookingChoice = { table: AvailableTable; startTime: string; endTime: string }
export type BookingItem = { menuItemId: number; name: string; quantity: number; expectedUnitPrice: string; note?: string }
export type BookingDraft = { search: BookingSearch; choice: BookingChoice; items: BookingItem[] }

export function validateBookingMenuItems(items: Pick<BookingItem, 'quantity' | 'note'>[], hasInvalidQuantity = false) {
  if (hasInvalidQuantity || items.some((item) => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 50)) {
    return 'Số lượng mỗi món phải là số nguyên từ 0 đến 50.'
  }
  if (items.length > 30) return 'Bạn có thể chọn tối đa 30 món khác nhau.'
  if (items.some((item) => (item.note?.length ?? 0) > 255)) return 'Ghi chú mỗi món tối đa 255 ký tự.'
  return ''
}

export function bookingDateTime(value: string) {
  return formatDateTimeVi(value, restaurantZone)
}

export function restaurantDate(date = new Date()) {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: restaurantZone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(date)
}

export function bookingTotal(items: Pick<BookingItem, 'expectedUnitPrice' | 'quantity'>[]) {
  const units = items.reduce((total, item) => {
    const [whole, fraction = ''] = item.expectedUnitPrice.split('.')
    const price = BigInt(whole) * 10000n + BigInt(fraction.padEnd(4, '0'))
    return total + price * BigInt(item.quantity)
  }, 0n)
  const fraction = (units % 10000n).toString().padStart(4, '0').replace(/0+$/, '')
  return `${units / 10000n}${fraction ? `.${fraction}` : ''}`
}

export function reservationWrite(draft: BookingDraft, contactName: string, contactPhone: string, note: string): ReservationWrite {
  return {
    tableId: draft.choice.table.id,
    startTime: draft.choice.startTime,
    partySize: draft.search.partySize,
    contactName: contactName.trim(),
    contactPhone: contactPhone.trim(),
    note: note.trim() || null,
    ...reservationItemsWrite(draft.items),
  }
}

export function reservationItemsWrite(items: BookingItem[]): ReservationItemsWrite {
  return {
    items: items.map(({ menuItemId, quantity, expectedUnitPrice, note }) => ({
      menuItemId, quantity, expectedUnitPrice, ...(note?.trim() ? { note: note.trim() } : {}),
    })),
    expectedTotal: bookingTotal(items),
  }
}

export function bookingAuthentication(draft: BookingDraft) {
  return { from: '/booking', bookingDraft: draft }
}
