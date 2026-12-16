import type { Reservation } from '../../api/bookingApi'
import { bookingDateTime } from '../../utils/booking'

export function ReservationFacts({ order }: { order: Reservation }) {
  return (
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
        {(order.cancellationReason || order.cancellationType === 'SYSTEM_EXPIRED') && (
          <div className="booking-wide">
            <dt>{order.cancellationType === 'REJECTED' ? 'Lý do từ chối' : 'Lý do hủy'}</dt>
            <dd>{order.cancellationType === 'SYSTEM_EXPIRED' ? 'Quá hạn duyệt đơn' : order.cancellationReason}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}
