import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { lookupCheckIn } from '../api/staffReservationsApi'
import type { CheckInMatch } from '../api/staffReservationsApi'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
import { ReservationStatusBadge } from '../components/booking/ReservationStatusBadge'
import { bookingDateTime, bookingError } from '../utils/booking'

export default function StaffCheckInPage() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [draft, setDraft] = useState<{ query: string; text: string }>()
  const [attempt, setAttempt] = useState(0)

  return (
    <section className="booking-page staff-reservations booking-stack" aria-labelledby="check-in-title">
      <header className="booking-heading">
        <h1 id="check-in-title">Check-in</h1>
        <div className="account-actions">
          <Link className="account-button" to="/staff">Danh sách đơn</Link>
          <Link className="account-button" to="/staff/floor-map">Sơ đồ bàn</Link>
          <Link className="account-button" to="/staff/menu">Tình trạng món</Link>
        </div>
      </header>
      <section className="account-card booking-stack" aria-label="Tra cứu đơn trong ngày">
        <form className="check-in-search" aria-label="Tra cứu check-in" onSubmit={(event) => {
          event.preventDefault()
          const value = String(new FormData(event.currentTarget).get('q') ?? '').trim()
          if (value === query) setAttempt((current) => current + 1)
          else setParams(value ? { q: value } : {})
        }}>
          <AccountField label="Mã đơn hoặc số điện thoại" name="q" type="search" required maxLength={32}
            value={draft?.query === query ? draft.text : query}
            onChange={(event) => setDraft({ query, text: event.currentTarget.value })} />
          <button className="account-button account-button--primary" type="submit">Tra cứu</button>
        </form>
        {query && <CheckInResults key={`${query}:${attempt}`} query={query} />}
      </section>
    </section>
  )
}

function CheckInResults({ query }: { query: string }) {
  const [matches, setMatches] = useState<CheckInMatch[] | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    const controller = new AbortController()
    void lookupCheckIn(query, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setMatches(result) },
      (cause: unknown) => {
        if (!controller.signal.aborted) setError(bookingError(cause, 'Không thể tra cứu. Vui lòng thử lại.'))
      },
    )
    return () => controller.abort()
  }, [query])

  if (error) return <AccountFeedback error={error} />
  if (!matches) return <p role="status">Đang tra cứu đơn trong ngày…</p>
  if (!matches.length) return <p role="status">Không tìm thấy đơn phù hợp trong ngày.</p>
  const source = new URLSearchParams({ from: 'check-in', q: query })
  return (
    <ul className="booking-orders" aria-label="Đơn khớp trong ngày">
      {matches.map(({ order, window }) => (
        <li key={order.id}>
          <div>
            <strong>{order.code} · {order.contactName}</strong>
            <small>{bookingDateTime(order.startTime)} · {order.areaName} · Bàn {order.tableCode} · {order.partySize} khách</small>
            <ReservationStatusBadge status={order.status} />
            {order.needsTableChange && <span className="staff-warning">Cần đổi bàn</span>}
            {order.status === 'CONFIRMED' && (
              <small>Check-in từ {bookingDateTime(window.opensAt)} đến trước {bookingDateTime(window.closesAt)}</small>
            )}
          </div>
          <Link className="account-button" to={`/staff/reservations/${order.id}?${source}`}
            aria-label={`Mở đơn ${order.code}`}>Mở đơn</Link>
        </li>
      ))}
    </ul>
  )
}
