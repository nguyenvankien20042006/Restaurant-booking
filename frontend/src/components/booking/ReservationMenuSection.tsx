import { useEffect, useRef, useState } from 'react'
import { updateReservationItems, type Reservation } from '../../api/bookingApi'
import { bookingError, reservationItemsWrite, validateBookingMenuItems, type BookingItem } from '../../utils/booking'
import {
  bookingPriceReview,
  itemsEditDeadline,
  itemsEditIssue,
  reservationCart,
  type BookingPriceReview,
} from '../../utils/bookingCart'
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
    <section
      className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
      aria-labelledby="order-items"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-light-outline-variant pb-3">
        <h2 id="order-items" ref={editorHeading} tabIndex={-1} className="font-title text-title-lg text-light-on-surface m-0">
          Món đặt trước
        </h2>
        {!editing && (
          <button
            ref={editButton}
            type="button"
            className="min-h-[40px] px-4 py-1.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer disabled:opacity-50"
            disabled={Boolean(issue)}
            aria-describedby={issue ? 'items-edit-issue' : undefined}
            onClick={() => {
              setSaved(false)
              setEditing(true)
            }}
          >
            Sửa món
          </button>
        )}
      </div>

      {editing ? (
        <ReservationItemsForm
          order={order}
          issue={issue}
          cancel={closeEditor}
          complete={(result) => {
            onSaved(result)
            setSaved(true)
            closeEditor()
          }}
        />
      ) : (
        <>
          {order.items.length ? (
            <ul className="flex flex-col gap-2 list-none pl-0 m-0">
              {order.items.map((item) => (
                <li
                  key={item.menuItemId}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E2D6C3] bg-light-surface-container-low"
                >
                  <div>
                    <strong className="font-title text-title-sm text-light-on-surface block">{item.itemName}</strong>
                    <small className="font-mono text-body-sm text-light-on-surface-variant block">
                      {item.quantity} phần × {formatVnd(item.unitPriceExact ?? item.unitPrice)}
                    </small>
                    {item.note && <small className="text-body-sm text-light-secondary block">Ghi chú: {item.note}</small>}
                  </div>
                  <strong className="font-mono text-mono-md text-light-primary tabular-nums">
                    {formatVnd(item.lineTotalExact ?? item.lineTotal)}
                  </strong>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-body-md text-light-on-surface-variant m-0">Không có món đặt trước.</p>
          )}

          <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2 border-t border-light-outline-variant">
            <span className="text-body-sm text-light-on-surface-variant">
              Tạm tính chưa gồm VAT, phí phục vụ và phát sinh tại quán
            </span>
            <strong className="font-mono text-title-lg text-light-primary tabular-nums">
              {formatVnd(order.estimatedTotalExact ?? order.estimatedTotal)}
            </strong>
          </div>

          <AccountFeedback message={saved ? 'Đã lưu món đặt trước.' : undefined} />
          {issue && (
            <p className="text-body-sm text-light-error font-label m-0" id="items-edit-issue">
              {issue}
            </p>
          )}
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
    <form
      ref={formRef}
      className="flex flex-col gap-gutter-md"
      aria-label="Sửa món đặt trước"
      onSubmit={(event) => {
        event.preventDefault()
        void save(items)
      }}
    >
      <BookingMenuEditor
        items={items}
        original={original}
        disabled={busy || Boolean(issue)}
        onChange={(updated) => { setItems(updated); setError('') }}
      />
      <AccountFeedback error={issue || error} />
      <div className="flex flex-wrap justify-end gap-2 pt-2 border-t border-light-outline-variant">
        <button
          className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
          type="button"
          disabled={busy}
          onClick={cancel}
        >
          Hủy chỉnh sửa
        </button>
        <button
          className="min-h-[44px] px-5 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer disabled:opacity-60"
          type="submit"
          disabled={busy || Boolean(issue)}
        >
          {busy ? 'Đang lưu món…' : 'Lưu món'}
        </button>
      </div>
      {review && !issue && (
        <BookingPriceDialog
          review={review}
          dismiss={() => setReview(null)}
          confirm={() => {
            setItems(review.items)
            void save(review.items)
          }}
        />
      )}
    </form>
  )
}
