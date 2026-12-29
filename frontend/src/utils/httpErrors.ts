import type { ApiRequestError } from '../api/httpClient.ts'

export const commonFieldLabels: Record<string, string> = {
  email: 'Email',
  fullName: 'Họ và tên',
  phone: 'Số điện thoại',
  contactName: 'Tên liên hệ',
  contactPhone: 'Số điện thoại',
  password: 'Mật khẩu',
  confirmPassword: 'Xác nhận mật khẩu',
  preferredLanguage: 'Ngôn ngữ ưu tiên',
  date: 'Ngày đến',
  time: 'Giờ đến',
  startTime: 'Giờ đến',
  partySize: 'Số khách',
  tableId: 'Bàn đã chọn',
  areaId: 'Khu vực',
  note: 'Ghi chú',
  items: 'Danh sách món',
  expectedTotal: 'Tạm tính món',
  reason: 'Lý do',
  q: 'Mã đơn hoặc số điện thoại',
  page: 'Số trang',
  categoryId: 'Danh mục',
  name: 'Tên',
  nameVi: 'Tên món (tiếng Việt)',
  nameEn: 'Tên món (tiếng Anh)',
  price: 'Giá bán',
  servingSize: 'Khẩu phần',
  spicyLevel: 'Độ cay',
  description: 'Mô tả tiếng Việt',
  descriptionEn: 'Mô tả tiếng Anh',
  tags: 'Thẻ gợi ý',
  imageUrl: 'Đường dẫn ảnh',
  code: 'Mã bàn',
  capacity: 'Sức chứa',
  sortOrder: 'Thứ tự hiển thị',
  status: 'Trạng thái',
  availability: 'Tình trạng món',
  'Idempotency-Key': 'Mã xác nhận gửi đơn',
}

function translateValidationReason(raw: string): string {
  const text = raw.trim()
  const lower = text.toLowerCase()
  if (!text || lower === 'bad' || lower === 'invalid') return 'chưa đúng định dạng'
  if (lower.includes('must not be blank') || lower.includes('is required') || lower.includes('must not be empty')) {
    return 'không được để trống'
  }
  if (lower.includes('must not be null')) return 'vui lòng nhập hoặc chọn giá trị'
  if (lower.includes('vietnamese mobile number')) {
    return 'phải là số di động Việt Nam bắt đầu bằng 0 hoặc +84 (10 số, đầu số 3/5/7/8/9)'
  }
  if (lower.includes('well-formed email') || lower.includes('valid email')) {
    return 'email không đúng định dạng (ví dụ ten@example.com)'
  }
  if (lower.includes('date and time at +07:00')) {
    return 'ngày giờ không hợp lệ theo múi giờ nhà hàng (+07:00)'
  }
  if (lower.includes('valid date')) return 'ngày không đúng định dạng (YYYY-MM-DD)'
  if (lower.includes('valid time')) return 'giờ không đúng định dạng (HH:mm)'
  if (lower.includes('uuid v4')) return 'mã gửi lặp không hợp lệ, hãy tải lại trang rồi thử lại'
  if (lower.includes('invalid page number')) return 'số trang không hợp lệ'
  if (lower.includes('reservation code or a vietnamese mobile')) {
    return 'vui lòng nhập mã đơn (vd RB261218-7K3QX) hoặc số di động Việt Nam'
  }
  if (lower.includes('http or https')) return 'đường dẫn ảnh phải bắt đầu bằng http:// hoặc https://'
  const between = text.match(/between\s+(\d+)\s+and\s+(\d+)/i)
  if (between) return `giá trị hoặc độ dài phải từ ${between[1]} đến ${between[2]}`
  const gte = text.match(/greater than or equal to\s+([\d.]+)/i)
  if (gte) return `phải lớn hơn hoặc bằng ${gte[1]}`
  const lte = text.match(/less than or equal to\s+([\d.]+)/i)
  if (lte) return `không được vượt quá ${lte[1]}`
  const maxLen = text.match(/at most\s+(\d+)|max(?:imum)?\s+(?:length\s+)?(\d+)/i)
  if (maxLen) return `tối đa ${maxLen[1] ?? maxLen[2]} ký tự`
  const minLen = text.match(/at least\s+(\d+)|min(?:imum)?\s+(?:length\s+)?(\d+)/i)
  if (minLen) return `tối thiểu ${minLen[1] ?? minLen[2]} ký tự`
  return text
}

export function validationFieldLabel(field: string): string {
  if (commonFieldLabels[field]) return commonFieldLabels[field]
  const itemMatch = field.match(/^items\[(\d+)\]\.(.+)$/)
  if (itemMatch) {
    const index = Number(itemMatch[1]) + 1
    const sub = itemMatch[2]
    const subLabels: Record<string, string> = {
      quantity: 'số lượng',
      note: 'ghi chú',
      menuItemId: 'mã món',
      expectedUnitPrice: 'đơn giá',
    }
    return `Món thứ ${index} (${subLabels[sub] ?? sub})`
  }
  return field
}

export function extractFieldErrors(error: ApiRequestError): Record<string, string> {
  const details = error.payload?.details
  if (!details || error.code !== 'VALIDATION_ERROR') return {}
  const result: Record<string, string> = {}
  for (const [field, value] of Object.entries(details)) {
    if (typeof value === 'string') {
      const reason = translateValidationReason(value)
      result[field] = reason.charAt(0).toUpperCase() + reason.slice(1) + (reason.endsWith('.') ? '' : '.')
    }
  }
  return result
}

export function validationDetailsMessage(error: ApiRequestError, heading = 'Vui lòng kiểm tra lại thông tin:'): string | undefined {
  if (error.code !== 'VALIDATION_ERROR') return undefined
  const details = error.payload?.details
  if (!details || typeof details !== 'object') return undefined
  const entries = Object.entries(details).filter(([, value]) => typeof value === 'string')
  if (entries.length === 0) return undefined
  const lines = entries.map(([field, raw]) => `${validationFieldLabel(field)}: ${translateValidationReason(String(raw))}.`)
  return `${heading}\n${lines.join('\n')}`
}

export function rateLimitMessage(error: ApiRequestError) {
  if (error.status !== 429) return undefined

  const wait = Number(error.retryAfter)
  return Number.isFinite(wait) && wait > 0
    ? `Quá nhiều yêu cầu. Vui lòng thử lại sau ${wait} giây.`
    : 'Quá nhiều yêu cầu. Vui lòng thử lại sau.'
}
