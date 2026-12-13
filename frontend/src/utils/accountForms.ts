import { ApiRequestError } from '../api/httpClient.ts'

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

export function validatePassword(password: string) {
  if (Array.from(password).length < 8) return 'Mật khẩu cần ít nhất 8 ký tự.'
  if (new TextEncoder().encode(password).length > 72) return 'Mật khẩu không được vượt quá 72 byte UTF-8.'
  return ''
}

export function validateContact(fullName: string, phone: string) {
  if (!fullName.trim()) return 'Vui lòng nhập họ và tên.'
  if (!/^(?:0|\+84)[35789][0-9]{8}$/.test(phone.trim())) {
    return 'Vui lòng nhập số di động Việt Nam bắt đầu bằng 0 hoặc +84.'
  }
  return ''
}

export function accountError(error: unknown, fallback: string) {
  if (!(error instanceof ApiRequestError)) return fallback
  if (error.status === 429) {
    const wait = Number(error.retryAfter)
    return wait > 0 ? `Quá nhiều yêu cầu. Vui lòng thử lại sau ${wait} giây.`
      : 'Quá nhiều yêu cầu. Vui lòng thử lại sau.'
  }
  if (error.code === 'VALIDATION_ERROR') {
    const fields = Object.keys(error.payload?.details ?? {}).map((field) => fieldLabels[field]).filter(Boolean)
    return fields.length ? `Vui lòng kiểm tra các trường sau: ${fields.join(', ')}.` : 'Vui lòng kiểm tra dữ liệu đã nhập.'
  }
  return accountErrors[error.code] ?? fallback
}
