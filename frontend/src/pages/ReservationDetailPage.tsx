import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { cancelReservation, getReservation, type Reservation } from '../api/bookingApi'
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
    <section className="flex flex-col gap-gutter-md" aria-labelledby="order-title">
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <Link
            className="inline-flex items-center gap-1 text-light-primary font-label text-label-md hover:underline no-underline"
            to="/reservations"
          >
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">arrow_back</span>
            <span>Về Đơn của tôi</span>
          </Link>
          <h1 id="order-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-light-on-surface m-0">
            Chi tiết đơn đặt bàn
          </h1>
        </div>
        {order && <ReservationStatusBadge status={order.status} />}
      </div>

      <AccountFeedback message={cancelled ? 'Đã hủy đơn đặt bàn.' : undefined} />

      {!order && !error && (
        <p className="text-body-md text-light-on-surface-variant m-0" role="status">
          Đang tải chi tiết đơn…
        </p>
      )}

      {error && (
        <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-lg flex flex-col items-start gap-2">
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

      {order && (
        <>
          <ReservationFacts order={order} />
          {(order.status === 'PENDING' || order.status === 'CONFIRMED') && (
            <CustomerCancellation
              order={order}
              onCancelled={(updated) => {
                setOrder(updated)
                setCancelled(true)
              }}
            />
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
    <section
      className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md"
      aria-label="Hủy đặt bàn"
    >
      {tooLate ? (
        <div
          id="customer-cancel-deadline"
          className="rounded-xl p-3 bg-light-error-container text-light-on-error-container flex items-start gap-2 text-body-sm font-label flex-1"
        >
          <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">lock_clock</span>
          <span>Đã qua hạn tự hủy. Vui lòng liên hệ nhà hàng để được hỗ trợ.</span>
        </div>
      ) : (
        <p className="text-body-sm text-light-on-surface-variant m-0" id="customer-cancel-deadline">
          Bạn có thể tự hủy đơn hoặc thay đổi món trước giờ đến ít nhất 120 phút.
        </p>
      )}

      <button
        className="min-h-[44px] px-gutter-md py-2 rounded-xl border border-light-error text-light-error font-label text-label-md hover:bg-light-error-container/30 cursor-pointer disabled:opacity-50"
        type="button"
        onClick={() => setOpen(true)}
        aria-describedby="customer-cancel-deadline"
        disabled={tooLate}
      >
        Hủy đơn
      </button>

      {open && (
        <ReservationActionDialog
          title="Hủy đơn đặt bàn"
          button="Xác nhận hủy"
          disabled={tooLate}
          dismiss={() => setOpen(false)}
          submit={async (data) => {
            onCancelled(await cancelReservation(order.id, String(data.get('reason') ?? '').trim()))
          }}
        >
          {tooLate && <p>Đã qua hạn tự hủy. Vui lòng liên hệ nhà hàng để được hỗ trợ.</p>}
          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md">Lý do hủy (không bắt buộc)</span>
            <textarea
              name="reason"
              maxLength={255}
              rows={3}
              className="rounded-xl border border-light-outline-variant px-3 py-2 text-body-sm"
            />
          </label>
        </ReservationActionDialog>
      )}
    </section>
  )
}
