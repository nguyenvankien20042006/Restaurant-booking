import { useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { listAreas, listTables } from '../api/floorApi'
import {
  changeStaffReservation,
  getReservationLogs,
  getStaffReservation,
  type ReservationLog,
  type StaffAction,
  type StaffReservationDetail,
} from '../api/staffReservationsApi'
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
    <section className="flex flex-col gap-gutter-md" aria-labelledby="staff-order-title">
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <Link
            className="inline-flex items-center gap-1 text-light-primary font-label text-label-md hover:underline no-underline"
            to={back.to}
          >
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">arrow_back</span>
            <span>{back.label}</span>
          </Link>
          <h1 id="staff-order-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface m-0">
            Chi tiết đơn đặt bàn
          </h1>
        </div>
        {view && <ReservationStatusBadge status={view.detail.reservation.status} />}
      </div>

      <AccountFeedback error={issue} message={message} />
      {!view && !issue && <p className="text-body-md text-light-on-surface-variant m-0" role="status">Đang tải chi tiết đơn…</p>}
      {error && (
        <div>
          <button
            className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
            type="button"
            onClick={refresh}
          >
            Thử lại
          </button>
        </div>
      )}

      {view && (
        <>
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
            <div className="xl:col-span-7 flex flex-col gap-gutter-md">
              <ReservationFacts order={view.detail.reservation} />
              <StaffItems detail={view.detail} />
            </div>
            <div className="xl:col-span-5 flex flex-col gap-gutter-md">
              <StaffActions
                detail={view.detail}
                onUpdated={(action) => {
                  setMessage(action === 'check-in' ? 'Đã check-in. Bàn đang phục vụ. Kiểm tra món đặt trước để báo bếp.'
                    : action === 'complete' ? 'Đã hoàn thành lượt đặt.' : 'Đã cập nhật đơn đặt bàn.')
                  refresh()
                }}
              />

              <section
                className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-sm"
                aria-labelledby="staff-history"
              >
                <h2 id="staff-history" className="font-title text-title-md text-light-on-surface m-0">
                  Nhật ký thao tác ({view.logs.length})
                </h2>
                {view.logs.length ? (
                  <ol className="flex flex-col gap-2 list-none pl-0 m-0">
                    {view.logs.map((log) => (
                      <li key={log.id} className="p-2.5 rounded-xl bg-light-surface-container-low border border-[#E2D6C3] text-body-sm">
                        <div className="flex items-center justify-between gap-2">
                          <strong className="font-label text-label-md text-light-on-surface">
                            {logActions[log.action] ?? log.action}
                          </strong>
                          <time dateTime={log.createdAt} className="font-mono text-mono-sm text-light-on-surface-variant">
                            {bookingDateTime(log.createdAt)}
                          </time>
                        </div>
                        <small className="text-light-on-surface-variant block mt-0.5">
                          {actorRoles[log.actorRole] ?? log.actorRole}{log.actorId === null ? '' : ` #${log.actorId}`}
                        </small>
                        {log.oldStatus && log.oldStatus !== log.newStatus && (
                          <p className="m-0 mt-1 font-label text-label-sm">
                            {reservationStatuses[log.oldStatus]} → {reservationStatuses[log.newStatus]}
                          </p>
                        )}
                        {log.previousTableId !== null && log.previousTableId !== log.newTableId && (
                          <p className="m-0 mt-1 font-mono text-mono-sm">
                            Bàn {log.previousTableCode ?? log.previousTableId} → {log.newTableCode ?? log.newTableId}
                          </p>
                        )}
                        {log.reason && <p className="m-0 mt-1 text-light-secondary">{log.reason}</p>}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="text-body-sm text-light-on-surface-variant m-0">Chưa có nhật ký thao tác.</p>
                )}
              </section>
            </div>
          </div>
        </>
      )}
    </section>
  )
}

function StaffItems({ detail }: { detail: StaffReservationDetail }) {
  const { reservation, itemWarnings } = detail
  const warnings = new Map(itemWarnings.map((item) => [item.menuItemId, item.code]))
  return (
    <section
      className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
      aria-labelledby="staff-order-items"
    >
      <h2 id="staff-order-items" className="font-title text-title-md text-light-on-surface m-0">
        Món đặt trước (Báo bếp)
      </h2>
      {reservation.items.length ? (
        <ul className="flex flex-col gap-2 list-none pl-0 m-0">
          {reservation.items.map((item) => (
            <li
              key={item.menuItemId}
              className="flex items-center justify-between gap-2 p-3 rounded-xl border border-[#E2D6C3] bg-light-surface-container-low"
            >
              <div>
                <strong className="font-title text-title-sm text-light-on-surface block">{item.itemName}</strong>
                <small className="font-mono text-body-sm text-light-on-surface-variant block">
                  {item.quantity} phần × {formatVnd(item.unitPriceExact ?? item.unitPrice)}
                </small>
                {item.note && <small className="text-body-sm text-light-secondary block">Ghi chú: {item.note}</small>}
                {warnings.has(item.menuItemId) && (
                  <span className="mt-1 inline-block px-2 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-label-sm">
                    {warnings.get(item.menuItemId) === 'MENU_ITEM_SOLD_OUT' ? 'Hết món' : 'Đã ẩn hoặc ngừng phục vụ'}
                  </span>
                )}
              </div>
              <strong className="font-mono text-mono-md text-light-primary tabular-nums">
                {formatVnd(item.lineTotalExact ?? item.lineTotal)}
              </strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-body-sm text-light-on-surface-variant m-0">Không có món đặt trước.</p>
      )}
      <div className="flex items-center justify-between pt-2 border-t border-light-outline-variant">
        <span className="font-title text-title-md">Tạm tính</span>
        <strong className="font-mono text-title-lg text-light-primary tabular-nums">
          {formatVnd(reservation.estimatedTotalExact ?? reservation.estimatedTotal)}
        </strong>
      </div>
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
    <section
      className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
      aria-labelledby="staff-order-actions"
    >
      <h2 id="staff-order-actions" className="font-title text-title-md text-light-on-surface m-0">
        Thao tác lễ tân
      </h2>

      {needsTableChange && (
        <div className="p-3 rounded-xl bg-light-error-container text-light-on-error-container text-body-sm font-label">
          Cần đổi bàn: Bàn hiện tại đang ngừng sử dụng.
        </div>
      )}

      {pending && (
        <p className="text-body-sm text-light-on-surface-variant m-0">
          {pastApproval ? 'Đã qua hạn duyệt.' : `Hạn duyệt: ${bookingDateTime(approvalDeadline)}`}
        </p>
      )}
      {confirmed && (
        <p className="text-body-sm text-light-on-surface-variant m-0">
          {checkInClosed
            ? 'Đã hết hạn giữ bàn.'
            : `Check-in từ ${bookingDateTime(checkInWindow.opensAt)} đến trước ${bookingDateTime(checkInWindow.closesAt)}`}
        </p>
      )}
      {serving && <p className="text-body-sm text-info font-label m-0">Đang phục vụ tại bàn.</p>}

      {blocksTable ? (
        <div className="flex flex-wrap gap-2 pt-2 border-t border-light-outline-variant">
          {pending && (
            <button
              type="button"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md shadow-sm disabled:opacity-50 cursor-pointer"
              disabled={cannotApprove}
              onClick={() => setAction('confirm')}
            >
              Duyệt đơn
            </button>
          )}
          {pending && (
            <button
              type="button"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-light-error text-light-error font-label text-label-md cursor-pointer"
              onClick={() => setAction('reject')}
            >
              Từ chối đơn
            </button>
          )}
          {confirmed && (
            <button
              type="button"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md shadow-sm disabled:opacity-50 cursor-pointer"
              disabled={cannotCheckIn}
              onClick={() => setAction('check-in')}
            >
              Check-in
            </button>
          )}
          {serving && (
            <button
              type="button"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md shadow-sm cursor-pointer"
              onClick={() => setAction('complete')}
            >
              Hoàn thành
            </button>
          )}
          <button
            type="button"
            className="min-h-[44px] px-3.5 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
            onClick={() => setAction('change-table')}
          >
            Đổi bàn
          </button>
          {unseated && (
            <button
              type="button"
              className="min-h-[44px] px-3.5 py-2 rounded-xl border border-light-outline-variant text-light-on-surface-variant font-label text-label-md cursor-pointer"
              onClick={() => setAction('cancel')}
            >
              Hủy đơn
            </button>
          )}
        </div>
      ) : (
        <p className="text-body-sm text-light-on-surface-variant m-0">Đơn đã kết thúc.</p>
      )}

      {action === 'change-table' && (
        <MoveTableDialog detail={detail} dismiss={() => setAction(null)} complete={() => onUpdated('change-table')} />
      )}
      {action && action !== 'change-table' && (
        <ReservationActionDialog
          title={actionLabels[action]}
          button="Xác nhận"
          dismiss={() => setAction(null)}
          disabled={(action === 'confirm' && cannotApprove) || (action === 'check-in' && cannotCheckIn)}
          submit={async (data) => {
            await changeStaffReservation(
              reservation.id,
              action === 'cancel' || action === 'reject'
                ? { action, reason: String(data.get('reason') ?? '').trim() }
                : { action },
            )
            onUpdated(action)
          }}
        >
          {action === 'cancel' || action === 'reject' ? (
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md">{action === 'reject' ? 'Lý do từ chối' : 'Lý do hủy'}</span>
              <textarea
                name="reason"
                required
                minLength={5}
                maxLength={255}
                rows={3}
                aria-describedby="staff-reason-hint"
                className="rounded-xl border border-light-outline-variant px-3 py-2 text-body-md"
              />
              <small id="staff-reason-hint" className="text-body-sm text-light-on-surface-variant">
                Nhập 5–255 ký tự.
              </small>
            </label>
          ) : (
            <p className="text-body-md m-0">
              {action === 'complete'
                ? `Kết thúc lượt phục vụ tại bàn ${reservation.tableCode}?`
                : action === 'check-in'
                  ? `Ghi nhận khách đã đến bàn ${reservation.tableCode}?`
                  : pastApproval
                    ? 'Đã qua hạn duyệt.'
                    : `Xác nhận đơn ${reservation.code} cho bàn ${reservation.tableCode}?`}
            </p>
          )}
        </ReservationActionDialog>
      )}
    </section>
  )
}

function MoveTableDialog({ detail, dismiss, complete }: {
  detail: StaffReservationDetail
  dismiss: () => void
  complete: () => void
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
          id: table.id,
          label: `${names.get(table.areaId) ?? 'Khu vực #' + table.areaId} · ${table.code} · ${table.capacity} chỗ`,
        })))
      },
      (cause: unknown) => {
        if (!signal.aborted) setError(bookingError(cause, 'Không thể tải danh sách bàn.'))
      },
    )
    return () => controller.abort()
  }, [attempt, partySize, tableId])

  return (
    <ReservationActionDialog
      title="Đổi bàn"
      button="Xác nhận đổi bàn"
      dismiss={dismiss}
      disabled={!choices?.length}
      submit={async (data) => {
        await changeStaffReservation(id, { action: 'change-table', tableId: Number(data.get('tableId')) })
        complete()
      }}
    >
      <p className="text-body-md m-0">
        Bàn hiện tại <strong className="font-mono">{tableCode}</strong>
      </p>
      {!choices && !error && <p className="text-body-sm text-light-on-surface-variant" role="status">Đang tải danh sách bàn…</p>}
      {error && (
        <div className="flex flex-col gap-2">
          <AccountFeedback error={error} />
          <button
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer self-start"
            type="button"
            onClick={() => {
              setError('')
              setAttempt((value) => value + 1)
            }}
          >
            Tải lại bàn
          </button>
        </div>
      )}
      {choices?.length === 0 && <p className="text-body-sm text-light-on-surface-variant">Không có bàn đang hoạt động đủ sức chứa.</p>}
      {Boolean(choices?.length) && (
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md">Bàn đích</span>
          <select
            name="tableId"
            required
            defaultValue=""
            className="min-h-[44px] rounded-xl border border-light-outline-variant bg-white px-3 py-2 text-body-md"
          >
            <option value="" disabled>Chọn bàn</option>
            {choices?.map((table) => <option key={table.id} value={table.id}>{table.label}</option>)}
          </select>
        </label>
      )}
    </ReservationActionDialog>
  )
}
