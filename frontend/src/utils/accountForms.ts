import { ApiRequestError } from '../api/httpClient.ts'
import { rateLimitMessage, validationDetailsMessage } from './httpErrors.ts'

const fieldLabels: Record<string, string> = {
  email: 'Email',
  fullName: 'Họ và tên',
  phone: 'Số điện thoại',
  password: 'Mật khẩu',
  confirmPassword: 'Xác nhận mật khẩu',
  preferredLanguage: 'Ngôn ngữ ưu tiên',
}

const accountErrors: Record<string, string> = {
  AUTH_INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  INVALID_CREDENTIALS: 'Email hoặc mật khẩu không đúng.',
  AUTH_REQUIRED: 'Bạn cần đăng nhập lại.',
  AUTH_TOKEN_EXPIRED: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
  AUTH_TOKEN_INVALID: 'Phiên đăng nhập không hợp lệ. Vui lòng đăng nhập lại.',
  ACCOUNT_LOCKED: 'Tài khoản đang bị khóa. Hãy liên hệ quản trị viên.',
  ACCESS_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
  EMAIL_ALREADY_EXISTS: 'Email này đã được sử dụng.',
  CANNOT_LOCK_SELF: 'Bạn không thể khóa tài khoản của mình.',
  LAST_ACTIVE_ADMIN: 'Phải giữ ít nhất một quản trị viên đang hoạt động.',
  RESOURCE_NOT_FOUND: 'Không tìm thấy tài khoản.',
}

export function validateEmail(email: string) {
  const trimmed = email.trim()
  if (!trimmed) return 'Vui lòng nhập email.'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Email không đúng định dạng (ví dụ ten@example.com).'
  return ''
}

export function validateFullName(fullName: string) {
  if (!fullName.trim()) return 'Vui lòng nhập họ và tên.'
  if (fullName.trim().length > 100) return 'Họ và tên tối đa 100 ký tự.'
  return ''
}

export function validatePhone(phone: string) {
  const compact = phone.trim().replace(/[\s.()-]/g, '')
  if (!compact) return 'Vui lòng nhập số điện thoại.'
  if (!/^(?:0|\+84)[35789][0-9]{8}$/.test(compact)) {
    return 'Vui lòng nhập số di động Việt Nam bắt đầu bằng 0 hoặc +84 (10 số, đầu số 3/5/7/8/9).'
  }
  return ''
}

export function validatePassword(password: string) {
  if (!password) return 'Vui lòng nhập mật khẩu.'
  if (Array.from(password).length < 8) return 'Mật khẩu cần ít nhất 8 ký tự.'
  if (new TextEncoder().encode(password).length > 72) return 'Mật khẩu không được vượt quá 72 byte UTF-8.'
  return ''
}

export function validateContact(fullName: string, phone: string) {
  return validateFullName(fullName) || validatePhone(phone)
}

export function accountError(error: unknown, fallback: string) {
  if (!(error instanceof ApiRequestError)) return fallback
  const rateLimit = rateLimitMessage(error)
  if (rateLimit) return rateLimit
  if (error.code === 'VALIDATION_ERROR') {
    const details = error.payload?.details ?? {}
    const hasSpecificReason = Object.values(details).some(
      (value) => typeof value === 'string' && !['bad', 'invalid', ''].includes(value.trim().toLowerCase()),
    )
    if (hasSpecificReason) {
      return validationDetailsMessage(error) ?? 'Vui lòng kiểm tra dữ liệu đã nhập.'
    }
    const fields = Object.keys(details).map((field) => fieldLabels[field]).filter(Boolean)
    return fields.length ? `Vui lòng kiểm tra các trường sau: ${fields.join(', ')}.` : 'Vui lòng kiểm tra dữ liệu đã nhập.'
  }
  return accountErrors[error.code] ?? fallback
}
