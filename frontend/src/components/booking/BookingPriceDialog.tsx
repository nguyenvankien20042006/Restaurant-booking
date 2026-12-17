import { useEffect, useId, useRef } from 'react'
import type { BookingPriceReview } from '../../utils/bookingCart'
import { formatVnd } from '../../utils/format'

export function BookingPriceDialog({ review, dismiss, confirm }: {
  review: BookingPriceReview
  dismiss: () => void
  confirm: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const cancel = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  useEffect(() => {
    const element = dialog.current
    const opener = document.activeElement
    element?.showModal()
    cancel.current?.focus()
    return () => {
      element?.close()
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus()
    }
  }, [])

  return (
    <dialog ref={dialog} className="account-card booking-price-dialog" aria-labelledby={titleId}
      onCancel={(event) => { event.preventDefault(); dismiss() }}>
      <div className="booking-stack">
        <h2 id={titleId}>Xác nhận lại giá món</h2>
        {review.changes.length > 0 && (
          <ul className="booking-cart" aria-label="Món có giá thay đổi">
            {review.changes.map((line) => (
              <li key={line.menuItemId}>
                <strong>{line.name}</strong>
                <dl className="booking-facts">
                  <div><dt>Đơn giá trước</dt><dd>{formatVnd(line.before)}</dd></div>
                  <div><dt>Đơn giá mới</dt><dd>{formatVnd(line.after)}</dd></div>
                </dl>
              </li>
            ))}
          </ul>
        )}
        <dl className="booking-facts">
          <div><dt>Tạm tính trước</dt><dd>{formatVnd(review.beforeTotal)}</dd></div>
          <div><dt>Tạm tính mới</dt><dd>{formatVnd(review.afterTotal)}</dd></div>
        </dl>
        <div className="account-actions">
          <button ref={cancel} className="account-button" type="button" onClick={dismiss}>Quay lại</button>
          <button className="account-button account-button--primary" type="button" onClick={confirm}>Chấp nhận giá mới</button>
        </div>
      </div>
    </dialog>
  )
}
