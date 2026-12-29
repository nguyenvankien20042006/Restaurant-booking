import { useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { createReservation, type Reservation, type ReservationWrite } from '../../api/bookingApi'
import { ApiRequestError } from '../../api/httpClient'
import type { User } from '../../types/auth'
import { validateFullName, validatePhone } from '../../utils/accountForms'
import { extractFieldErrors } from '../../utils/httpErrors'
import {
  bookingAuthentication,
  bookingDateTime,
  bookingError,
  bookingTotal,
  overlappingReservationCode,
  reservationItemsWrite,
  reservationWrite,
  type BookingDraft,
  type BookingItem,
} from '../../utils/booking'
import { bookingAttempt, clearBookingAttempt } from '../../utils/bookingAttempt'
import { bookingPriceReview, type BookingPriceReview } from '../../utils/bookingCart'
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
  const [conflictOrderCode, setConflictOrderCode] = useState<string | null>(null)
  const [showMyOrdersLink, setShowMyOrdersLink] = useState(false)
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
  const [shouldFindTable, setShouldFindTable] = useState(false)
  const [priceReview, setPriceReview] = useState<{ quote: BookingPriceReview; data: ReservationWrite } | null>(null)
  const { choice, search, items } = draft

  function clearFieldError(name: string) {
    setFieldErrors((current) => {
      if (!current[name]) return current
      const next = { ...current }
      delete next[name]
      return next
    })
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (sending.current || user?.role !== 'CUSTOMER') return
    const inputs = new FormData(event.currentTarget)
    const contactName = String(inputs.get('contactName') ?? '')
    const contactPhone = String(inputs.get('contactPhone') ?? '')
    const note = String(inputs.get('note') ?? '')
    const nextFieldErrors: Record<string, string> = {}
    const nameErr = validateFullName(contactName)
    const phoneErr = validatePhone(contactPhone)
    if (nameErr) nextFieldErrors.contactName = nameErr
    if (phoneErr) nextFieldErrors.contactPhone = phoneErr
    if (note.length > 500) nextFieldErrors.note = 'Ghi chú đơn tối đa 500 ký tự.'
    setShouldFindTable(false)
    setConflictOrderCode(null)
    setShowMyOrdersLink(false)
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError('')
      return
    }
    setFieldErrors({})
    setError('')
    void send(reservationWrite(draft, contactName, contactPhone, note), items)
  }

  async function send(data: ReservationWrite, selected: BookingItem[]) {
    const form = formRef.current
    if (!form || sending.current || user?.role !== 'CUSTOMER') return
    sending.current = true
    setBusy(true)
    setPriceReview(null)
    setError('')
    setConflictOrderCode(null)
    setShowMyOrdersLink(false)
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
      if (cause instanceof ApiRequestError) {
        const serverFields = extractFieldErrors(cause)
        if (Object.keys(serverFields).length > 0) {
          setFieldErrors(serverFields)
          setError('')
          return
        }
      }
      setConflictOrderCode(overlappingReservationCode(cause))
      setShowMyOrdersLink(cause instanceof ApiRequestError && cause.code === 'ACTIVE_RESERVATION_LIMIT')
      setError(bookingError(
        cause,
        'Chưa nhận được xác nhận. Bạn có thể gửi lại với cùng thông tin.',
        { startTime: choice.startTime, endTime: choice.endTime },
      ))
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
    <div className="flex flex-col gap-gutter-lg">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-gutter-md flex flex-col gap-2">
          <h3 className="font-title text-title-md text-light-on-surface m-0">Thông tin đặt bàn</h3>
          <p className="text-body-md m-0">
            Khung giờ giữ bàn: <strong className="font-mono">{bookingDateTime(choice.startTime)}–{bookingDateTime(choice.endTime).slice(11)}</strong> (120 phút) · <strong>{search.partySize} khách</strong>
          </p>
          <p className="text-body-md m-0">
            Khu vực &amp; Bàn: <strong>{choice.table.areaName} · Bàn {choice.table.code}</strong>
          </p>
        </div>

        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-gutter-md flex flex-col justify-between gap-2">
          <div>
            <h3 className="font-title text-title-md text-light-on-surface m-0 mb-1.5">Món đặt trước</h3>
            {items.length > 0 ? (
              <ul className="flex flex-col gap-1 text-body-sm list-none pl-0 m-0" aria-label="Món đặt trước">
                {items.map((item) => (
                  <li key={item.menuItemId}>
                    <div className="flex justify-between gap-2">
                      <span>{item.name} × {item.quantity}</span>
                      <span className="font-mono tabular-nums">{formatVnd(item.expectedUnitPrice)}</span>
                    </div>
                    {item.note && <small className="text-light-on-surface-variant block">Ghi chú: {item.note}</small>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-sm text-light-on-surface-variant m-0">Không có món đặt trước.</p>
            )}
          </div>
          <div className="border-t border-light-outline-variant pt-2 flex justify-between items-baseline">
            <span className="font-title text-title-md">Tạm tính</span>
            <span className="font-mono text-title-lg text-light-primary tabular-nums">
              {formatVnd(bookingTotal(items))}
            </span>
          </div>
        </div>
      </div>

      {sessionNotice ?? (user?.role === 'CUSTOMER' ? (
        <form className="flex flex-col gap-gutter-md" aria-label="Xác nhận đặt bàn" key={user.id} ref={formRef} noValidate onSubmit={submit}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <AccountField
              label="Tên liên hệ"
              name="contactName"
              required
              maxLength={100}
              autoComplete="name"
              defaultValue={user.fullName}
              disabled={busy}
              error={fieldErrors.contactName}
              onChange={() => clearFieldError('contactName')}
            />
            <AccountField
              label="Số điện thoại"
              name="contactPhone"
              type="tel"
              required
              maxLength={32}
              autoComplete="tel"
              defaultValue={user.phone}
              disabled={busy}
              error={fieldErrors.contactPhone}
              onChange={() => clearFieldError('contactPhone')}
            />
            <div className="sm:col-span-2 flex flex-col gap-1.5">
              <label className="flex flex-col gap-1.5">
                <span className="font-label text-label-md text-light-on-surface">Ghi chú đơn (tối đa 500 ký tự)</span>
                <textarea
                  name="note"
                  rows={2}
                  maxLength={500}
                  disabled={busy}
                  onChange={() => clearFieldError('note')}
                  placeholder="Ví dụ: Có trẻ nhỏ, cần ghế em bé"
                  aria-invalid={fieldErrors.note ? true : undefined}
                  className={`w-full rounded-xl border px-3 py-2 text-body-sm text-light-on-surface ${
                    fieldErrors.note
                      ? 'border-light-error bg-light-error-container/15 focus:border-light-error'
                      : 'border-light-outline-variant bg-white'
                  }`}
                />
              </label>
              {fieldErrors.note && (
                <p className="m-0 flex items-start gap-1 text-body-sm font-medium text-light-error" role="alert">
                  <span className="material-symbols-outlined text-title-sm shrink-0 mt-px" aria-hidden="true">error</span>
                  <span>{fieldErrors.note}</span>
                </p>
              )}
            </div>
          </div>
          <AccountFeedback error={error} />
          {(conflictOrderCode || showMyOrdersLink) && (
            <div className="flex flex-wrap items-center gap-2">
              {conflictOrderCode && (
                <Link
                  to={`/reservations/${encodeURIComponent(conflictOrderCode)}`}
                  className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl border border-light-error/40 bg-white text-light-error font-label text-label-md hover:bg-light-error-container/30 no-underline"
                >
                  Xem đơn {conflictOrderCode} →
                </Link>
              )}
              {showMyOrdersLink && (
                <Link
                  to="/reservations"
                  className="min-h-[44px] inline-flex items-center px-4 py-2 rounded-xl border border-light-error/40 bg-white text-light-error font-label text-label-md hover:bg-light-error-container/30 no-underline"
                >
                  Mở Đơn của tôi →
                </Link>
              )}
            </div>
          )}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-sm border-t border-light-outline-variant">
            <button
              className="min-h-[44px] px-gutter-md py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-lg cursor-pointer"
              type="button"
              onClick={back}
              disabled={busy}
            >
              ← Quay lại
            </button>
            <div className="flex flex-wrap items-center gap-2">
              {shouldFindTable && (
                <button
                  className="min-h-[44px] px-gutter-md py-2 rounded-xl border border-light-secondary text-light-secondary font-label text-label-md cursor-pointer"
                  type="button"
                  onClick={searchAgain}
                >
                  Tìm bàn khác
                </button>
              )}
              <button
                className="min-h-[44px] px-gutter-lg py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
                type="submit"
                disabled={busy}
              >
                {busy ? 'Đang gửi đơn…' : 'Gửi yêu cầu đặt bàn'}
              </button>
            </div>
          </div>
        </form>
      ) : (
        <div className="flex flex-col gap-3 rounded-xl bg-info-container/40 border border-info p-gutter-md">
          <p className="text-body-md text-light-on-surface m-0">
            {user ? 'Hãy dùng tài khoản khách hàng để gửi đơn đặt bàn.' : 'Đăng nhập để gửi yêu cầu đặt bàn.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="min-h-[44px] px-gutter-md py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
              type="button"
              onClick={back}
            >
              ← Quay lại
            </button>
            {!user && (
              <>
                <Link
                  className="min-h-[44px] inline-flex items-center px-gutter-lg py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md no-underline"
                  to="/login"
                  state={authentication}
                >
                  Đăng nhập
                </Link>
                <Link
                  className="min-h-[44px] inline-flex items-center px-gutter-md py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md text-light-on-surface no-underline"
                  to="/register"
                  state={authentication}
                >
                  Đăng ký
                </Link>
              </>
            )}
          </div>
        </div>
      ))}

      {priceReview && user?.role === 'CUSTOMER' && !sessionNotice && (
        <BookingPriceDialog
          review={priceReview.quote}
          dismiss={() => setPriceReview(null)}
          confirm={() => {
            const updated = priceReview.quote.items
            changeItems(updated)
            void send({ ...priceReview.data, ...reservationItemsWrite(updated) }, updated)
          }}
        />
      )}
    </div>
  )
}
