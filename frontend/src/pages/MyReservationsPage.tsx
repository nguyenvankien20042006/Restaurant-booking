import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { listMyReservations, type ReservationPage, type ReservationStatus } from '../api/bookingApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { ReservationStatusBadge } from '../components/booking/ReservationStatusBadge'
import { bookingDateTime, bookingError, reservationStatuses } from '../utils/booking'
import { formatVnd } from '../utils/format'

export default function MyReservationsPage() {
  const statusField = useId()
  const [status, setStatus] = useState<ReservationStatus | ''>('')
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [result, setResult] = useState<ReservationPage | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    void listMyReservations(page, status || undefined, controller.signal).then(
      (data) => { if (!controller.signal.aborted) setResult(data) },
      (cause: unknown) => {
        if (!controller.signal.aborted) setError(bookingError(cause, 'Không thể tải danh sách đơn.'))
      },
    )
    return () => controller.abort()
  }, [attempt, page, status])

  function changePage(next: number) {
    setError('')
    setResult(null)
    setPage(next)
  }

  return (
    <section className="flex flex-col gap-gutter-md" aria-labelledby="orders-title">
      {/* Atmospheric Banner */}
      <div className="relative rounded-2xl overflow-hidden shadow-md border border-white/20 bg-[#1B2E22]">
        <img
          src="/images/hero_nha_hang_moc.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#13261B]/90 via-[#1D2D21]/85 to-[#2F4F3B]/80" />
        <div className="relative z-10 p-5 md:p-6 flex flex-wrap items-center justify-between gap-gutter-md text-white">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 font-label text-label-sm mb-2">
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                receipt_long
              </span>
              Quản lý đặt chỗ
            </span>
            <h1 id="orders-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-white m-0">
              Đơn của tôi
            </h1>
            <p className="text-body-md text-emerald-100/90 m-0 mt-1">
              Theo dõi đơn đặt bàn, sửa món trước giờ hẹn từ 120 phút trở lên hoặc tự hủy đơn.
            </p>
          </div>
          <Link
            className="min-h-[44px] inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#1E140B] font-label text-label-lg shadow-md no-underline transition"
            to="/booking"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              event_seat
            </span>
            <span>Đặt bàn ngay</span>
          </Link>
        </div>
      </div>

      <section
        className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
        aria-label="Danh sách đơn đặt bàn"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-light-outline-variant">
          <h2 className="font-title text-title-md text-light-on-surface m-0">Danh sách đơn đặt bàn</h2>
          <div className="flex items-center gap-2">
            <label htmlFor={statusField} className="font-label text-label-sm text-light-on-surface-variant">
              Trạng thái
            </label>
            <select
              id={statusField}
              value={status}
              onChange={(event) => {
                const next = event.currentTarget.value as ReservationStatus | ''
                if (next === status) return
                changePage(0)
                setStatus(next)
              }}
              className="rounded-xl border border-light-outline-variant px-3 py-2 text-body-sm bg-white"
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(reservationStatuses).map(([code, label]) => (
                <option key={code} value={code}>{label}</option>
              ))}
            </select>
          </div>
        </div>

        {!result && !error && (
          <p className="text-body-md text-light-on-surface-variant m-0" role="status">
            Đang tải đơn đặt bàn…
          </p>
        )}

        {error && (
          <div className="flex flex-col gap-2 items-start">
            <AccountFeedback error={error} />
            <button
              className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
              type="button"
              onClick={() => {
                setError('')
                setAttempt((value) => value + 1)
              }}
            >
              Thử lại
            </button>
          </div>
        )}

        {result && (
          <>
            {result.items.length === 0 ? (
              <div className="p-gutter-lg text-center flex flex-col items-center gap-2">
                <span className="material-symbols-outlined text-display-lg text-light-outline" aria-hidden="true">
                  event_busy
                </span>
                <p className="font-title text-title-md text-light-on-surface m-0" role="status">
                  Không có đơn phù hợp.
                </p>
                <Link
                  to="/booking"
                  className="mt-1 px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md no-underline"
                >
                  Đặt bàn ngay
                </Link>
              </div>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm list-none pl-0 m-0">
                {result.items.map((order) => (
                  <li key={order.id}>
                    <Link
                      to={`/reservations/${order.code}`}
                      className="flex items-center justify-between gap-3 p-4 rounded-xl border border-[#E2D6C3] bg-light-surface-container-low hover:border-light-primary hover:bg-light-surface-container transition no-underline"
                    >
                      <div className="min-w-0">
                        <strong className="font-mono text-title-md text-light-primary block">
                          {order.code}
                        </strong>
                        <small className="font-mono text-body-sm text-light-on-surface-variant block mt-0.5 tabular-nums">
                          {bookingDateTime(order.startTime)} · Bàn {order.tableCode} · {order.partySize} khách
                        </small>
                        {order.createdAt && (
                          <small className="font-mono text-label-sm text-light-on-surface-variant/80 block mt-0.5 tabular-nums">
                            Đặt lúc {bookingDateTime(order.createdAt)}
                          </small>
                        )}
                      </div>
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <ReservationStatusBadge status={order.status} />
                        <small className="font-mono text-mono-sm text-light-on-surface font-semibold tabular-nums">
                          {formatVnd(order.estimatedTotalExact ?? order.estimatedTotal)}
                        </small>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}

            {(result.totalPages > 1 || result.page > 0) && (
              <nav
                className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant text-body-sm text-light-on-surface-variant"
                aria-label="Phân trang đơn đặt bàn"
              >
                <button
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm disabled:opacity-50 cursor-pointer"
                  type="button"
                  disabled={result.page === 0}
                  onClick={() => changePage(result.page - 1)}
                >
                  Trang trước
                </button>
                <span role="status">
                  Trang {result.page + 1} / {Math.max(result.page + 1, result.totalPages)}
                </span>
                <button
                  className="min-h-[40px] px-3 py-1.5 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm disabled:opacity-50 cursor-pointer"
                  type="button"
                  disabled={result.page + 1 >= result.totalPages}
                  onClick={() => changePage(result.page + 1)}
                >
                  Trang sau
                </button>
              </nav>
            )}
          </>
        )}
      </section>
    </section>
  )
}
