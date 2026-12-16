import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { listAreas, listTables } from '../api/floorApi'
import { changeStaffReservation, getReservationLogs, getStaffReservation } from '../api/staffReservationsApi'
import type { ReservationLog, StaffAction, StaffReservationDetail } from '../api/staffReservationsApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { ReservationActionDialog } from '../components/booking/ReservationActionDialog'
import { ReservationFacts } from '../components/booking/ReservationFacts'
import { ReservationStatusBadge } from '../components/booking/ReservationStatusBadge'
import { useBookingDeadline } from '../components/booking/useBookingDeadline'
import { bookingDateTime, bookingError, reservationStatuses } from '../utils/booking'
import { formatVnd } from '../utils/format'

const actionLabels: Record<StaffAction, string> = {
  confirm: 'Duyệt đơn', reject: 'Từ chối đơn', cancel: 'Hủy đơn', 'change-table': 'Đổi bàn',
  'check-in': 'Check-in', complete: 'Hoàn thành',
}

const logActions: Record<string, string> = {
  CREATE: 'Tạo đơn', CONFIRM: 'Duyệt đơn', REJECT: 'Từ chối đơn',
  CANCEL: 'Hủy đơn', CHANGE_TABLE: 'Đổi bàn', UPDATE_ITEMS: 'Sửa món',
  CHECK_IN: 'Check-in', COMPLETE: 'Hoàn thành', SYSTEM_EXPIRED: 'Tự hủy do quá hạn duyệt', NO_SHOW: 'Không đến',
}

const actorRoles: Record<string, string> = {
  CUSTOMER: 'Khách hàng', RECEPTIONIST: 'Lễ tân', ADMIN: 'Quản trị viên', SYSTEM: 'Hệ thống',
}

type DetailView = { detail: StaffReservationDetail; logs: ReservationLog[] }

export default function StaffReservationDetailPage() {
  const { id = '' } = useParams()
  const { search } = useLocation()
  const origin = new URLSearchParams(search)
  const from = origin.get('from')
  const lookupQuery = origin.get('q')
  const back = from === 'check-in'
    ? { to: `/staff/check-in${lookupQuery ? '?' + new URLSearchParams({ q: lookupQuery }) : ''}`, label: 'Về tra cứu check-in' }
    : from === 'floor-map'
      ? { to: '/staff/floor-map', label: 'Về sơ đồ bàn' }
      : { to: `/staff${search}`, label: 'Về danh sách đơn' }
  const orderId = Number(id)
  const [view, setView] = useState<DetailView | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!Number.isSafeInteger(orderId) || orderId <= 0) return
    const controller = new AbortController()
    const signal = controller.signal
    void Promise.all([getStaffReservation(orderId, signal), getReservationLogs(orderId, signal)]).then(
      ([detail, logs]) => { if (!signal.aborted) setView({ detail, logs }) },
      (cause: unknown) => {
        if (!signal.aborted) setError(bookingError(cause, 'Không thể tải chi tiết đơn.'))
      },
    )
    return () => controller.abort()
  }, [attempt, orderId])

  function refresh() {
    setView(null)
    setError('')
    setAttempt((value) => value + 1)
  }

  const issue = !Number.isSafeInteger(orderId) || orderId <= 0 ? 'Không tìm thấy đơn đặt bàn.' : error
  return (
    <section className="booking-page staff-reservations booking-stack" aria-labelledby="staff-order-title">
      <Link className="booking-back-link" to={back.to}>{back.label}</Link>
      <header className="booking-heading">
        <h1 id="staff-order-title">Chi tiết đơn đặt bàn</h1>
        {view && <ReservationStatusBadge status={view.detail.reservation.status} />}
      </header>
      <AccountFeedback error={issue} message={message} />
      {!view && !issue && <p role="status">Đang tải chi tiết đơn…</p>}
      {error && <div className="account-actions"><button className="account-button" type="button" onClick={refresh}>Thử lại</button></div>}
      {view && (
        <>
          <div className="staff-order-overview">
            <ReservationFacts order={view.detail.reservation} />
            <StaffActions detail={view.detail} onUpdated={(action) => {
              setMessage(action === 'check-in' ? 'Đã check-in. Bàn đang phục vụ. Kiểm tra món đặt trước để báo bếp.'
                : action === 'complete' ? 'Đã hoàn thành lượt đặt.' : 'Đã cập nhật đơn đặt bàn.')
              refresh()
            }} />
          </div>
          <StaffItems detail={view.detail} />
          <section className="account-card booking-stack" aria-labelledby="staff-history">
            <h2 id="staff-history">Nhật ký thao tác</h2>
            {view.logs.length ? (
              <ol className="staff-history">
                {view.logs.map((log) => (
                  <li key={log.id}>
                    <div className="booking-heading">
                      <strong>{logActions[log.action] ?? log.action}</strong>
                      <time dateTime={log.createdAt}>{bookingDateTime(log.createdAt)}</time>
                    </div>
                    <small>{actorRoles[log.actorRole] ?? log.actorRole}{log.actorId === null ? '' : ` #${log.actorId}`}</small>
                    {log.oldStatus && log.oldStatus !== log.newStatus && (
                      <p>{reservationStatuses[log.oldStatus]} → {reservationStatuses[log.newStatus]}</p>
                    )}
                    {log.previousTableId !== null && log.previousTableId !== log.newTableId && (
                      <p>Bàn {log.previousTableCode ?? log.previousTableId} → {log.newTableCode ?? log.newTableId}</p>
                    )}
                    {log.reason && <p className="booking-item-note">{log.reason}</p>}
                  </li>
                ))}
              </ol>
            ) : <p>Chưa có nhật ký thao tác.</p>}
          </section>
        </>
      )}
    </section>
  )
}

function StaffItems({ detail }: { detail: StaffReservationDetail }) {
  const { reservation, itemWarnings } = detail
  const warnings = new Map(itemWarnings.map((item) => [item.menuItemId, item.code]))
  return (
    <section className="account-card booking-stack" aria-labelledby="staff-order-items">
      <h2 id="staff-order-items">Món đặt trước</h2>
      {reservation.items.length ? (
        <ul className="booking-orders">
          {reservation.items.map((item) => (
            <li key={item.menuItemId}>
              <div>
                <strong>{item.itemName}</strong>
                <small>{item.quantity} phần × {formatVnd(item.unitPriceExact ?? item.unitPrice)}</small>
                {item.note && <small className="booking-item-note">{item.note}</small>}
                {warnings.has(item.menuItemId) && (
                  <span className="staff-warning">{warnings.get(item.menuItemId) === 'MENU_ITEM_SOLD_OUT'
                    ? 'Hết món' : 'Đã ẩn hoặc ngừng phục vụ'}</span>
                )}
              </div>
              <strong>{formatVnd(item.lineTotalExact ?? item.lineTotal)}</strong>
            </li>
          ))}
        </ul>
      ) : <p>Không có món đặt trước.</p>}
      <p className="booking-total">Tạm tính <strong>{formatVnd(reservation.estimatedTotalExact ?? reservation.estimatedTotal)}</strong></p>
    </section>
  )
}

function StaffActions({ detail, onUpdated }: { detail: StaffReservationDetail; onUpdated: (action: StaffAction) => void }) {
  const [action, setAction] = useState<StaffAction | null>(null)
  const { reservation, needsTableChange, approvalDeadline, checkInWindow } = detail
  const pastApproval = useBookingDeadline(Date.parse(approvalDeadline))
  const checkInOpen = useBookingDeadline(Date.parse(checkInWindow.opensAt))
  const checkInClosed = useBookingDeadline(Date.parse(checkInWindow.closesAt))
  const pending = reservation.status === 'PENDING'
  const confirmed = reservation.status === 'CONFIRMED'
  const serving = reservation.status === 'CHECKED_IN'
  const unseated = pending || confirmed
  const blocksTable = unseated || serving
  const cannotApprove = needsTableChange || pastApproval
  const cannotCheckIn = needsTableChange || !checkInOpen || checkInClosed
  return (
    <section className="account-card booking-stack" aria-labelledby="staff-order-actions">
      <h2 id="staff-order-actions">Thao tác</h2>
      {needsTableChange && <p className="staff-warning">Cần đổi bàn</p>}
      {pending && <p className="booking-muted">{pastApproval ? 'Đã qua hạn duyệt.'
        : `Hạn duyệt ${bookingDateTime(approvalDeadline)}`}</p>}
      {confirmed && <p className="booking-muted">{checkInClosed ? 'Đã hết hạn giữ bàn.'
        : `Check-in từ ${bookingDateTime(checkInWindow.opensAt)} đến trước ${bookingDateTime(checkInWindow.closesAt)}`}</p>}
      {serving && <p className="booking-muted">Đang phục vụ</p>}
      {blocksTable ? (
        <div className="account-actions">
          {pending && <button type="button" className="account-button account-button--primary" disabled={cannotApprove}
            onClick={() => setAction('confirm')}>Duyệt đơn</button>}
          {pending && <button type="button" className="account-button"
            onClick={() => setAction('reject')}>Từ chối đơn</button>}
          {confirmed && <button type="button" className="account-button account-button--primary" disabled={cannotCheckIn}
            onClick={() => setAction('check-in')}>Check-in</button>}
          {serving && <button type="button" className="account-button account-button--primary"
            onClick={() => setAction('complete')}>Hoàn thành</button>}
          <button type="button" className="account-button" onClick={() => setAction('change-table')}>Đổi bàn</button>
          {unseated && <button type="button" className="account-button"
            onClick={() => setAction('cancel')}>Hủy đơn</button>}
        </div>
      ) : <p className="booking-muted">Đơn đã kết thúc.</p>}
      {action === 'change-table' && (
        <MoveTableDialog detail={detail} dismiss={() => setAction(null)} complete={() => onUpdated('change-table')} />
      )}
      {action && action !== 'change-table' && (
        <ReservationActionDialog title={actionLabels[action]} button="Xác nhận" dismiss={() => setAction(null)}
          disabled={(action === 'confirm' && cannotApprove) || (action === 'check-in' && cannotCheckIn)}
          submit={async (data) => {
            await changeStaffReservation(reservation.id, action === 'cancel' || action === 'reject'
              ? { action, reason: String(data.get('reason') ?? '').trim() } : { action })
            onUpdated(action)
          }}>
          {action === 'cancel' || action === 'reject' ? (
            <label className="account-field">
              <span>{action === 'reject' ? 'Lý do từ chối' : 'Lý do hủy'}</span>
              <textarea name="reason" required minLength={5} maxLength={255} rows={3} aria-describedby="staff-reason-hint" />
              <small id="staff-reason-hint">Nhập 5–255 ký tự.</small>
            </label>
          ) : (
            <p>{action === 'complete' ? `Kết thúc lượt phục vụ tại bàn ${reservation.tableCode}?`
              : action === 'check-in' ? `Ghi nhận khách đã đến bàn ${reservation.tableCode}?`
                : pastApproval ? 'Đã qua hạn duyệt.' : `Xác nhận đơn ${reservation.code} cho bàn ${reservation.tableCode}?`}</p>
          )}
        </ReservationActionDialog>
      )}
    </section>
  )
}

function MoveTableDialog({ detail, dismiss, complete }: {
  detail: StaffReservationDetail; dismiss: () => void; complete: () => void
}) {
  const { id, partySize, tableId, tableCode } = detail.reservation
  const [choices, setChoices] = useState<{ id: number; label: string }[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    const signal = controller.signal
    void Promise.all([listTables({ minCapacity: partySize }, signal), listAreas(signal)]).then(
      ([tables, areas]) => {
        if (signal.aborted) return
        const names = new Map(areas.map((area) => [area.id, area.name]))
        setChoices(tables.filter((table) => table.id !== tableId).map((table) => ({
          id: table.id, label: `${names.get(table.areaId) ?? 'Khu vực #' + table.areaId} · ${table.code} · ${table.capacity} chỗ`,
        })))
      },
      (cause: unknown) => { if (!signal.aborted) setError(bookingError(cause, 'Không thể tải danh sách bàn.')) },
    )
    return () => controller.abort()
  }, [attempt, partySize, tableId])

  return (
    <ReservationActionDialog title="Đổi bàn" button="Xác nhận đổi bàn" dismiss={dismiss} disabled={!choices?.length}
      submit={async (data) => {
        await changeStaffReservation(id, { action: 'change-table', tableId: Number(data.get('tableId')) })
        complete()
      }}>
      <p>Bàn hiện tại <strong>{tableCode}</strong></p>
      {!choices && !error && <p role="status">Đang tải danh sách bàn…</p>}
      {error && (
        <div className="account-actions">
          <AccountFeedback error={error} />
          <button className="account-button" type="button" onClick={() => {
            setError('')
            setAttempt((value) => value + 1)
          }}>Tải lại bàn</button>
        </div>
      )}
      {choices?.length === 0 && <p>Không có bàn đang hoạt động đủ sức chứa.</p>}
      {Boolean(choices?.length) && (
        <label className="account-field">
          <span>Bàn đích</span>
          <select name="tableId" required defaultValue="">
            <option value="" disabled>Chọn bàn</option>
            {choices?.map((table) => <option key={table.id} value={table.id}>{table.label}</option>)}
          </select>
        </label>
      )}
    </ReservationActionDialog>
  )
}
