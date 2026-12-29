import type { Reservation } from '../../api/bookingApi'
import { bookingDateTime } from '../../utils/booking'

export function ReservationFacts({ order }: { order: Reservation }) {
  return (
    <section
      className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
      aria-labelledby="order-information"
    >
      <h2 id="order-information" className="font-mono text-headline-md text-light-primary font-bold m-0">
        {order.code}
      </h2>
      <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md m-0">
        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Giờ đến</dt>
          <dd className="font-mono text-body-md text-light-on-surface m-0 mt-0.5 tabular-nums">
            {bookingDateTime(order.startTime)}
          </dd>
        </div>
        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Giờ kết thúc</dt>
          <dd className="font-mono text-body-md text-light-on-surface m-0 mt-0.5 tabular-nums">
            {bookingDateTime(order.endTime)}
          </dd>
        </div>
        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Khu vực và bàn</dt>
          <dd className="font-mono text-body-md text-light-on-surface m-0 mt-0.5">
            {order.areaName} · {order.tableCode}
          </dd>
        </div>
        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Số khách</dt>
          <dd className="font-mono text-body-md text-light-on-surface m-0 mt-0.5">{order.partySize}</dd>
        </div>
        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Tên liên hệ</dt>
          <dd className="text-body-md text-light-on-surface m-0 mt-0.5 font-medium">{order.contactName}</dd>
        </div>
        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
          <dt className="font-label text-label-sm text-light-on-surface-variant">Số điện thoại</dt>
          <dd className="font-mono text-body-md text-light-primary m-0 mt-0.5 tabular-nums">{order.contactPhone}</dd>
        </div>
        {order.createdAt && (
          <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
            <dt className="font-label text-label-sm text-light-on-surface-variant">Thời gian đặt đơn</dt>
            <dd className="font-mono text-body-md text-light-on-surface m-0 mt-0.5 tabular-nums">
              {bookingDateTime(order.createdAt)}
            </dd>
          </div>
        )}
        {order.note && (
          <div className="sm:col-span-2 lg:col-span-3 bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
            <dt className="font-label text-label-sm text-light-on-surface-variant">Ghi chú</dt>
            <dd className="text-body-md text-light-on-surface m-0 mt-0.5">{order.note}</dd>
          </div>
        )}
        {(order.cancellationReason || order.cancellationType === 'SYSTEM_EXPIRED') && (
          <div className="sm:col-span-2 lg:col-span-3 bg-light-error-container/50 border border-light-error/30 rounded-xl p-3">
            <dt className="font-label text-label-sm text-light-on-error-container">
              {order.cancellationType === 'REJECTED' ? 'Lý do từ chối' : 'Lý do hủy'}
            </dt>
            <dd className="text-body-md text-light-on-error-container m-0 mt-0.5 font-medium">
              {order.cancellationType === 'SYSTEM_EXPIRED' ? 'Quá hạn duyệt đơn' : order.cancellationReason}
            </dd>
          </div>
        )}
      </dl>
    </section>
  )
}
