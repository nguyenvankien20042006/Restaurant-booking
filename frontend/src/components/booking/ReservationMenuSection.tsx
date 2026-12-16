import { useEffect, useRef, useState } from 'react'
import { updateReservationItems } from '../../api/bookingApi'
import type { Reservation } from '../../api/bookingApi'
import { bookingError, reservationItemsWrite, validateBookingMenuItems } from '../../utils/booking'
import type { BookingItem } from '../../utils/booking'
import { bookingPriceReview, itemsEditDeadline, itemsEditIssue, reservationCart } from '../../utils/bookingCart'
import type { BookingPriceReview } from '../../utils/bookingCart'
import { formatVnd } from '../../utils/format'
import { AccountFeedback } from '../account/AccountFields'
import { BookingMenuEditor } from './BookingMenuEditor'
import { BookingPriceDialog } from './BookingPriceDialog'

export function ReservationMenuSection({ order, onSaved }: {
  order: Reservation
  onSaved: (order: Reservation) => void
}) {
  const [now, setNow] = useState(Date.now)
  const [editing, setEditing] = useState(false)
  const [saved, setSaved] = useState(false)
  const deadline = itemsEditDeadline(order.startTime)
  const issue = itemsEditIssue(order, now)
  const editButton = useRef<HTMLButtonElement>(null)
  const editorHeading = useRef<HTMLHeadingElement>(null)

  useEffect(() => {
    let timer: number | undefined
    function schedule() {
      const time = Date.now()
      const remaining = deadline - time
      if (remaining >= 0) timer = window.setTimeout(schedule, Math.min(remaining + 1, 2147483647))
      else setNow(time)
    }
    schedule()
    return () => window.clearTimeout(timer)
  }, [deadline])

  useEffect(() => {
    if (editing) editorHeading.current?.focus()
  }, [editing])

  function closeEditor() {
    setEditing(false)
    requestAnimationFrame(() => editButton.current?.focus())
  }

  return (
    <section className="account-card booking-stack" aria-labelledby="order-items">
      <h2 id="order-items" ref={editorHeading} tabIndex={-1}>Món đặt trước</h2>
      {editing ? (
        <ReservationItemsForm order={order} issue={issue} cancel={closeEditor} complete={(result) => {
          onSaved(result)
          setSaved(true)
          closeEditor()
        }} />
      ) : (
        <>
          {order.items.length ? (
            <ul className="booking-orders">
              {order.items.map((item) => (
                <li key={item.menuItemId}>
                  <div>
                    <strong>{item.itemName}</strong>
                    <small>{item.quantity} phần × {formatVnd(item.unitPriceExact ?? item.unitPrice)}</small>
                    {item.note && <small className="booking-item-note">{item.note}</small>}
                  </div>
                  <strong>{formatVnd(item.lineTotalExact ?? item.lineTotal)}</strong>
                </li>
              ))}
            </ul>
          ) : <p>Không có món đặt trước.</p>}
          <p className="booking-total">Tạm tính <strong>{formatVnd(order.estimatedTotalExact ?? order.estimatedTotal)}</strong></p>
          <AccountFeedback message={saved ? 'Đã lưu món đặt trước.' : undefined} />
          {issue && <p className="booking-muted" id="items-edit-issue">{issue}</p>}
          <div className="account-actions">
            <button ref={editButton} type="button" className="account-button" disabled={Boolean(issue)}
              aria-describedby={issue ? 'items-edit-issue' : undefined} onClick={() => {
                setSaved(false)
                setEditing(true)
              }}>Sửa món</button>
          </div>
        </>
      )}
    </section>
  )
}

function ReservationItemsForm({ order, issue, cancel, complete }: {
  order: Reservation
  issue: string
  cancel: () => void
  complete: (order: Reservation) => void
}) {
  const [original] = useState(() => reservationCart(order))
  const [items, setItems] = useState(original)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [review, setReview] = useState<BookingPriceReview | null>(null)
  const formRef = useRef<HTMLFormElement>(null)
  const sending = useRef(false)

  async function save(selected: BookingItem[]) {
    const form = formRef.current
    if (!form || sending.current) return
    setReview(null)
    const validation = itemsEditIssue(order, Date.now()) || validateBookingMenuItems(selected)
    setError(validation)
    if (validation) return

    sending.current = true
    setBusy(true)
    try {
      const updated = await updateReservationItems(order.id, reservationItemsWrite(selected))
      if (form.isConnected) complete(updated)
    } catch (cause) {
      if (form.isConnected) {
        const priceReview = bookingPriceReview(cause, selected)
        if (priceReview) setReview(priceReview)
        else setError(bookingError(cause, 'Chưa thể lưu thay đổi. Vui lòng thử lại.'))
      }
    } finally {
      sending.current = false
      if (form.isConnected) setBusy(false)
    }
  }

  return (
    <form ref={formRef} className="account-form" aria-label="Sửa món đặt trước" onSubmit={(event) => {
      event.preventDefault()
      void save(items)
    }}>
      <BookingMenuEditor items={items} original={original} disabled={busy || Boolean(issue)}
        onChange={(updated) => { setItems(updated); setError('') }} />
      <AccountFeedback error={issue || error} />
      <div className="account-actions">
        <button className="account-button" type="button" disabled={busy} onClick={cancel}>Hủy chỉnh sửa</button>
        <button className="account-button account-button--primary" type="submit" disabled={busy || Boolean(issue)}>
          {busy ? 'Đang lưu món…' : 'Lưu món'}
        </button>
      </div>
      {review && !issue && (
        <BookingPriceDialog review={review} dismiss={() => setReview(null)} confirm={() => {
          setItems(review.items)
          void save(review.items)
        }} />
      )}
    </form>
  )
}
