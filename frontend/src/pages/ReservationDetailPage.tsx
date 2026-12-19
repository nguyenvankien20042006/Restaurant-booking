import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { cancelReservation, getReservation } from '../api/bookingApi'
import type { Reservation } from '../api/bookingApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { ReservationActionDialog } from '../components/booking/ReservationActionDialog'
import { ReservationFacts } from '../components/booking/ReservationFacts'
import { ReservationMenuSection } from '../components/booking/ReservationMenuSection'
import { ReservationStatusBadge } from '../components/booking/ReservationStatusBadge'
import { useBookingDeadline } from '../components/booking/useBookingDeadline'
import { bookingError } from '../utils/booking'
import { itemsEditDeadline } from '../utils/bookingCart'

export default function ReservationDetailPage() {
  const { code = '' } = useParams()
  const [order, setOrder] = useState<Reservation | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [cancelled, setCancelled] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    void getReservation(code, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setOrder(result) },
      (cause: unknown) => {
        if (!controller.signal.aborted) setError(bookingError(cause, 'Không thể tải chi tiết đơn.'))
      },
    )
    return () => controller.abort()
  }, [attempt, code])

  return (
    <section className="booking-page booking-stack" aria-labelledby="order-title">
      <Link className="booking-back-link" to="/reservations">Về Đơn của tôi</Link>
      <header className="booking-heading">
        <h1 id="order-title">Chi tiết đơn đặt bàn</h1>
        {order && <ReservationStatusBadge status={order.status} />}
      </header>
      <AccountFeedback message={cancelled ? 'Đã hủy đơn đặt bàn.' : undefined} />
      {!order && !error && <p role="status">Đang tải chi tiết đơn…</p>}
      {error && (
        <div className="account-card booking-stack">
          <AccountFeedback error={error} />
          <button className="account-button" type="button" onClick={() => {
            setError('')
            setAttempt((value) => value + 1)
          }}>Thử lại</button>
        </div>
      )}
      {order && (
        <>
          <ReservationFacts order={order} />
          {(order.status === 'PENDING' || order.status === 'CONFIRMED') && (
            <CustomerCancellation order={order} onCancelled={(updated) => {
              setOrder(updated)
              setCancelled(true)
            }} />
          )}
          <ReservationMenuSection order={order} onSaved={setOrder} />
        </>
      )}
    </section>
  )
}

function CustomerCancellation({ order, onCancelled }: { order: Reservation; onCancelled: (order: Reservation) => void }) {
  const [open, setOpen] = useState(false)
  const tooLate = useBookingDeadline(itemsEditDeadline(order.startTime) + 1)

  return (
    <section className="account-card booking-stack" aria-label="Hủy đặt bàn">
      {tooLate ? (
        <p id="customer-cancel-deadline">Đã qua hạn tự hủy. Vui lòng liên hệ nhà hàng để được hỗ trợ.</p>
      ) : (
        <p className="booking-policy-note" id="customer-cancel-deadline">
          Bạn có thể tự hủy đơn hoặc thay đổi món trước giờ đến ít nhất 120 phút.
        </p>
      )}
      <div className="account-actions">
        <button className="account-button" type="button" onClick={() => setOpen(true)}
          aria-describedby="customer-cancel-deadline" disabled={tooLate}>Hủy đơn</button>
      </div>
      {open && (
        <ReservationActionDialog title="Hủy đơn đặt bàn" button="Xác nhận hủy" disabled={tooLate}
          dismiss={() => setOpen(false)} submit={async (data) => {
            onCancelled(await cancelReservation(order.id, String(data.get('reason') ?? '').trim()))
          }}>
          {tooLate && <p>Đã qua hạn tự hủy. Vui lòng liên hệ nhà hàng để được hỗ trợ.</p>}
          <label className="account-field">
            <span>Lý do hủy (không bắt buộc)</span>
            <textarea name="reason" maxLength={255} rows={3} />
          </label>
        </ReservationActionDialog>
      )}
    </section>
  )
}
