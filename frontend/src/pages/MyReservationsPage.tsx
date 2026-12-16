import { useEffect, useId, useState } from 'react'
import { Link } from 'react-router'
import { listMyReservations } from '../api/bookingApi'
import type { ReservationPage, ReservationStatus } from '../api/bookingApi'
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
    <section className="booking-page booking-stack" aria-labelledby="orders-title">
      <header className="booking-heading">
        <h1 id="orders-title">Đơn của tôi</h1>
        <Link className="account-button account-button--primary" to="/booking">Đặt bàn</Link>
      </header>
      <section className="account-card booking-stack" aria-label="Danh sách đơn đặt bàn">
        <div className="account-field booking-filter">
          <label htmlFor={statusField}>Trạng thái</label>
          <select id={statusField} value={status} onChange={(event) => {
            const next = event.currentTarget.value as ReservationStatus | ''
            if (next === status) return
            changePage(0)
            setStatus(next)
          }}>
            <option value="">Tất cả trạng thái</option>
            {Object.entries(reservationStatuses).map(([code, label]) => <option key={code} value={code}>{label}</option>)}
          </select>
        </div>
        {!result && !error && <p role="status">Đang tải đơn đặt bàn…</p>}
        {error && (
          <div className="booking-stack">
            <AccountFeedback error={error} />
            <button className="account-button" type="button" onClick={() => {
              setError('')
              setAttempt((value) => value + 1)
            }}>Thử lại</button>
          </div>
        )}
        {result && (
          <>
            {result.items.length === 0 ? <p role="status">Không có đơn phù hợp.</p> : (
              <ul className="booking-orders">
                {result.items.map((order) => (
                  <li key={order.id}>
                    <div>
                      <Link to={`/reservations/${order.code}`}>{order.code}</Link>
                      <small>{bookingDateTime(order.startTime)} · Bàn {order.tableCode} · {order.partySize} khách</small>
                    </div>
                    <div>
                      <ReservationStatusBadge status={order.status} />
                      <small>{formatVnd(order.estimatedTotalExact ?? order.estimatedTotal)}</small>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            {(result.totalPages > 1 || result.page > 0) && (
              <nav className="booking-pagination" aria-label="Phân trang đơn đặt bàn">
                <button className="account-button" type="button" disabled={result.page === 0}
                  onClick={() => changePage(result.page - 1)}>Trang trước</button>
                <span role="status">Trang {result.page + 1} / {Math.max(result.page + 1, result.totalPages)}</span>
                <button className="account-button" type="button" disabled={result.page + 1 >= result.totalPages}
                  onClick={() => changePage(result.page + 1)}>Trang sau</button>
              </nav>
            )}
          </>
        )}
      </section>
    </section>
  )
}
