import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { getReservation } from '../api/bookingApi'
import type { Reservation } from '../api/bookingApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { ReservationStatusBadge } from '../components/booking/ReservationStatusBadge'
import { bookingDateTime, bookingError } from '../utils/booking'
import { formatVnd } from '../utils/format'

export default function ReservationDetailPage() {
  const { code = '' } = useParams()
  const [order, setOrder] = useState<Reservation | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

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
          <section className="account-card booking-stack" aria-labelledby="order-information">
            <h2 id="order-information">{order.code}</h2>
            <dl className="booking-facts">
              <div><dt>Giờ đến</dt><dd>{bookingDateTime(order.startTime)}</dd></div>
              <div><dt>Giờ kết thúc</dt><dd>{bookingDateTime(order.endTime)}</dd></div>
              <div><dt>Khu vực và bàn</dt><dd>{order.areaName} · {order.tableCode}</dd></div>
              <div><dt>Số khách</dt><dd>{order.partySize}</dd></div>
              <div><dt>Tên liên hệ</dt><dd>{order.contactName}</dd></div>
              <div><dt>Số điện thoại</dt><dd>{order.contactPhone}</dd></div>
              {order.note && <div className="booking-wide"><dt>Ghi chú</dt><dd>{order.note}</dd></div>}
              {order.cancellationReason && (
                <div className="booking-wide"><dt>Lý do hủy hoặc từ chối</dt><dd>{order.cancellationReason}</dd></div>
              )}
            </dl>
          </section>
          <section className="account-card booking-stack" aria-labelledby="order-items">
            <h2 id="order-items">Món đặt trước</h2>
            {order.items.length ? (
              <ul className="booking-orders">
                {order.items.map((item) => (
                  <li key={item.menuItemId}>
                    <div>
                      <strong>{item.itemName}</strong>
                      <small>{item.quantity} phần × {formatVnd(item.unitPriceExact ?? item.unitPrice)}</small>
                      {item.note && <small>{item.note}</small>}
                    </div>
                    <strong>{formatVnd(item.lineTotalExact ?? item.lineTotal)}</strong>
                  </li>
                ))}
              </ul>
            ) : <p>Không có món đặt trước.</p>}
            <p className="booking-total">Tạm tính <strong>{formatVnd(order.estimatedTotalExact ?? order.estimatedTotal)}</strong></p>
          </section>
        </>
      )}
    </section>
  )
}
