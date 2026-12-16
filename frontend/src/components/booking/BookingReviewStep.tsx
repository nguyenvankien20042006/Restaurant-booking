import { useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { Link } from 'react-router'
import { createReservation } from '../../api/bookingApi'
import type { Reservation, ReservationWrite } from '../../api/bookingApi'
import { ApiRequestError } from '../../api/httpClient'
import type { User } from '../../types/auth'
import { validateContact } from '../../utils/accountForms'
import { bookingAuthentication, bookingDateTime, bookingError, bookingTotal, reservationItemsWrite, reservationWrite } from '../../utils/booking'
import type { BookingDraft, BookingItem } from '../../utils/booking'
import { bookingAttempt, clearBookingAttempt } from '../../utils/bookingAttempt'
import { bookingPriceReview } from '../../utils/bookingCart'
import type { BookingPriceReview } from '../../utils/bookingCart'
import { formatVnd } from '../../utils/format'
import { AccountFeedback, AccountField } from '../account/AccountFields'
import { BookingPriceDialog } from './BookingPriceDialog'

export function BookingReviewStep({ draft, user, sessionNotice, changeItems, back, searchAgain, complete }: {
  draft: BookingDraft
  user: User | null
  sessionNotice?: ReactNode
  changeItems: (items: BookingItem[]) => void
  back: () => void
  searchAgain: () => void
  complete: (reservation: Reservation) => void
}) {
  const lastAttempt = useRef<Awaited<ReturnType<typeof bookingAttempt>> | undefined>(undefined)
  const formRef = useRef<HTMLFormElement>(null)
  const sending = useRef(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [shouldFindTable, setShouldFindTable] = useState(false)
  const [priceReview, setPriceReview] = useState<{ quote: BookingPriceReview; data: ReservationWrite } | null>(null)
  const { choice, search, items } = draft

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current || user?.role !== 'CUSTOMER') return
    const inputs = new FormData(event.currentTarget)
    const contactName = String(inputs.get('contactName'))
    const contactPhone = String(inputs.get('contactPhone'))
    const validation = validateContact(contactName, contactPhone)
    setShouldFindTable(false)
    setError(validation)
    if (validation) return
    void send(reservationWrite(draft, contactName, contactPhone, String(inputs.get('note'))), items)
  }

  async function send(data: ReservationWrite, selected: BookingItem[]) {
    const form = formRef.current
    if (!form || sending.current || user?.role !== 'CUSTOMER') return
    sending.current = true
    setBusy(true)
    setPriceReview(null)
    setError('')
    setShouldFindTable(false)
    try {
      const attempt = await bookingAttempt(user.id, data, lastAttempt.current)
      lastAttempt.current = attempt
      const order = await createReservation(data, attempt.key)
      if (form.isConnected) {
        clearBookingAttempt(user.id)
        complete(order)
      }
    } catch (cause) {
      if (!form.isConnected) return
      const quote = bookingPriceReview(cause, selected)
      if (quote) {
        setPriceReview({ quote, data })
        return
      }
      if (cause instanceof ApiRequestError && cause.code === 'IDEMPOTENCY_KEY_REUSED') {
        lastAttempt.current = undefined
        clearBookingAttempt(user.id)
      }
      setError(bookingError(cause, 'Chưa nhận được xác nhận. Bạn có thể gửi lại với cùng thông tin.'))
      setShouldFindTable(cause instanceof ApiRequestError && (
        cause.code === 'TABLE_ALREADY_BOOKED'
        || cause.code === 'TABLE_NOT_AVAILABLE'
        || cause.code === 'CUSTOMER_OVERLAPPING_RESERVATION'
        || cause.code === 'BOOKING_LEAD_TIME_VIOLATION'
        || cause.code === 'BOOKING_TOO_FAR_AHEAD'
        || cause.code === 'OUTSIDE_OPENING_HOURS'
      ))
    } finally {
      sending.current = false
      if (form.isConnected) setBusy(false)
    }
  }

  const authentication = bookingAuthentication(draft)
  return (
    <div className="booking-stack">
      <dl className="booking-facts">
        <div><dt>Giờ đến</dt><dd>{bookingDateTime(choice.startTime)}</dd></div>
        <div><dt>Khu vực và bàn</dt><dd>{choice.table.areaName} · {choice.table.code}</dd></div>
        <div><dt>Số khách</dt><dd>{search.partySize}</dd></div>
        <div><dt>Tạm tính món</dt><dd>{formatVnd(bookingTotal(items))}</dd></div>
      </dl>
      {items.length > 0 ? (
        <ul className="booking-review-items" aria-label="Món đặt trước">
          {items.map((item) => (
            <li key={item.menuItemId}>
              {item.name} · {item.quantity} phần · {formatVnd(item.expectedUnitPrice)} / phần
              {item.note && <small className="booking-item-note">{item.note}</small>}
            </li>
          ))}
        </ul>
      ) : <p className="booking-muted">Không có món đặt trước.</p>}
      {sessionNotice ?? (user?.role === 'CUSTOMER' ? (
        <form className="account-form" aria-label="Xác nhận đặt bàn" key={user.id} ref={formRef} onSubmit={submit}>
          <div className="booking-contact">
            <AccountField label="Tên liên hệ" name="contactName" required maxLength={100} autoComplete="name"
              defaultValue={user.fullName} disabled={busy} />
            <AccountField label="Số điện thoại" name="contactPhone" type="tel" required maxLength={32} autoComplete="tel"
              defaultValue={user.phone} disabled={busy} />
            <label className="account-field booking-wide">
              <span>Ghi chú</span>
              <textarea name="note" rows={2} maxLength={500} disabled={busy} />
            </label>
          </div>
          <AccountFeedback error={error} />
          <div className="account-actions">
            <button className="account-button" type="button" onClick={back} disabled={busy}>Quay lại</button>
            {shouldFindTable && <button className="account-button" type="button" onClick={searchAgain}>Tìm bàn khác</button>}
            <button className="account-button account-button--primary" type="submit" disabled={busy}>
              {busy ? 'Đang gửi đơn…' : 'Gửi yêu cầu đặt bàn'}
            </button>
          </div>
        </form>
      ) : (
        <div className="booking-stack">
          <p>{user ? 'Hãy dùng tài khoản khách hàng để gửi đơn đặt bàn.' : 'Đăng nhập để gửi yêu cầu đặt bàn.'}</p>
          <div className="account-actions">
            <button className="account-button" type="button" onClick={back}>Quay lại</button>
            {!user && (
              <>
                <Link className="account-button account-button--primary" to="/login" state={authentication}>Đăng nhập</Link>
                <Link className="account-button" to="/register" state={authentication}>Đăng ký</Link>
              </>
            )}
          </div>
        </div>
      ))}
      {priceReview && user?.role === 'CUSTOMER' && !sessionNotice && (
        <BookingPriceDialog review={priceReview.quote} dismiss={() => setPriceReview(null)} confirm={() => {
          const updated = priceReview.quote.items
          changeItems(updated)
          void send({ ...priceReview.data, ...reservationItemsWrite(updated) }, updated)
        }} />
      )}
    </div>
  )
}
