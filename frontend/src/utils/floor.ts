import { ApiRequestError } from '../api/httpClient.ts'
import { rateLimitMessage, validationDetailsMessage } from './httpErrors.ts'

const floorErrors: Record<string, string> = {
  AREA_NAME_EXISTS: 'Tên khu vực đã tồn tại.',
  AREA_HAS_ACTIVE_TABLES: 'Hãy ngừng sử dụng các bàn trong khu vực trước.',
  AREA_NOT_EMPTY: 'Hãy chuyển hoặc xóa các bàn trong khu vực trước.',
  AREA_INACTIVE: 'Bàn đang sử dụng cần thuộc khu vực đang hoạt động.',
  TABLE_CODE_EXISTS: 'Mã bàn đã tồn tại.',
  TABLE_CAPACITY_CONFLICT: 'Sức chứa mới thấp hơn số khách của một đơn còn hiệu lực.',
  TABLE_IN_SERVICE: 'Bàn đang phục vụ khách. Hãy hoàn thành lượt phục vụ trước.',
  TABLE_HAS_UNFINISHED_RESERVATIONS: 'Bàn còn đơn chưa kết thúc. Hãy xử lý các đơn đó trước.',
  VALIDATION_ERROR: 'Vui lòng kiểm tra lại dữ liệu đã nhập.',
  RESOURCE_NOT_FOUND: 'Mục này không còn tồn tại. Hãy tải lại danh sách.',
  ACCESS_DENIED: 'Bạn không có quyền thực hiện thao tác này.',
}

export function floorError(cause: unknown, fallback: string) {
  if (!(cause instanceof ApiRequestError)) return fallback
  if (cause.code === 'VALIDATION_ERROR') {
    return validationDetailsMessage(cause) ?? floorErrors.VALIDATION_ERROR
  }
  return rateLimitMessage(cause) ?? floorErrors[cause.code] ?? fallback
}
