import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { lookupCheckIn, type CheckInMatch } from '../api/staffReservationsApi'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
import { ReservationStatusBadge } from '../components/booking/ReservationStatusBadge'
import { bookingDateTime, bookingError } from '../utils/booking'

export default function StaffCheckInPage() {
  const [params, setParams] = useSearchParams()
  const query = params.get('q') ?? ''
  const [draft, setDraft] = useState<{ query: string; text: string }>()
  const [attempt, setAttempt] = useState(0)

  return (
    <section className="flex flex-col gap-gutter-md" aria-labelledby="check-in-title">
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md">
        <h1 id="check-in-title" className="font-headline text-headline-lg-mobile md:text-headline-lg m-0 text-light-on-surface">
          Check-in &amp; Báo bếp
        </h1>
        <p className="text-body-sm text-light-on-surface-variant m-0 mt-1">
          Chỉ cho phép Check-in đơn Đã xác nhận, đúng khung giờ nhận bàn và bàn đang sẵn sàng.
        </p>
      </div>

      <section
        className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
        aria-label="Tra cứu đơn trong ngày"
      >
        <form
          className="flex flex-wrap items-end gap-2"
          aria-label="Tra cứu check-in"
          onSubmit={(event) => {
            event.preventDefault()
            const value = String(new FormData(event.currentTarget).get('q') ?? '').trim()
            if (value === query) setAttempt((current) => current + 1)
            else setParams(value ? { q: value } : {})
          }}
        >
          <div className="flex-1 min-w-[220px]">
            <AccountField
              label="Mã đơn hoặc số điện thoại"
              name="q"
              type="search"
              required
              maxLength={32}
              placeholder="Nhập mã RB261218-7K3QX hoặc SĐT..."
              value={draft?.query === query ? draft.text : query}
              onChange={(event) => setDraft({ query, text: event.currentTarget.value })}
            />
          </div>
          <button
            className="min-h-[44px] px-5 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer"
            type="submit"
          >
            Tra cứu
          </button>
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
  if (!matches) return <p className="text-body-md text-light-on-surface-variant m-0" role="status">Đang tra cứu đơn trong ngày…</p>
  if (!matches.length) return <p className="text-body-md text-light-on-surface-variant m-0" role="status">Không tìm thấy đơn phù hợp trong ngày.</p>

  const source = new URLSearchParams({ from: 'check-in', q: query })
  return (
    <ul className="flex flex-col gap-2 list-none pl-0 m-0" aria-label="Đơn khớp trong ngày">
      {matches.map(({ order, window }) => (
        <li
          key={order.id}
          className="p-3.5 rounded-xl border border-[#E2D6C3] bg-light-surface-container-low flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex flex-col gap-1">
            <div className="flex flex-wrap items-center gap-2">
              <strong className="font-mono text-title-md text-light-primary">
                {order.code} · {order.contactName}
              </strong>
              <ReservationStatusBadge status={order.status} />
              {order.needsTableChange && (
                <span className="px-2 py-0.5 rounded bg-light-error-container text-light-on-error-container font-label text-label-sm">
                  Cần đổi bàn
                </span>
              )}
            </div>
            <small className="font-mono text-body-sm text-light-on-surface-variant tabular-nums">
              {bookingDateTime(order.startTime)} · {order.areaName} · Bàn {order.tableCode} · {order.partySize} khách
            </small>
            {order.status === 'CONFIRMED' && (
              <small className="text-body-sm text-info font-label">
                Check-in từ {bookingDateTime(window.opensAt)} đến trước {bookingDateTime(window.closesAt)}
              </small>
            )}
          </div>
          <Link
            className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md no-underline hover:opacity-95"
            to={`/staff/reservations/${order.id}?${source}`}
            aria-label={`Mở đơn ${order.code}`}
          >
            Mở đơn →
          </Link>
        </li>
      ))}
    </ul>
  )
}
