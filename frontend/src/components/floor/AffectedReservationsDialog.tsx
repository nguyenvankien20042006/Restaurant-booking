import { useEffect, useRef } from 'react'
import type { AffectedReservation } from '../../api/floorApi'
import { formatDateTimeVi } from '../../utils/format'

export function AffectedReservationsDialog({ code, reservations, dismiss }: {
  code: string
  reservations: AffectedReservation[]
  dismiss: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const closeButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (!element) return
    element.showModal()
    closeButton.current?.focus()
    return () => element.close()
  }, [])

  return (
    <dialog ref={dialog} className="account-card floor-warning" aria-labelledby="floor-warning-title"
      aria-describedby="floor-warning-description" onCancel={(event) => { event.preventDefault(); dismiss() }}>
      <h2 id="floor-warning-title">Đơn cần đổi bàn</h2>
      <p id="floor-warning-description">
        Bàn {code} đã ngừng sử dụng. Có {reservations.length} đơn cần đổi bàn trước khi nhận khách.
      </p>
      <ul className="floor-affected">
        {reservations.map((reservation) => (
          <li key={reservation.id}>
            <strong>{reservation.code}</strong>
            <div>
              <time dateTime={reservation.startTime}>
                {formatDateTimeVi(reservation.startTime, 'Asia/Ho_Chi_Minh')}
              </time>
              <span>{reservation.partySize} khách</span>
              <span>{reservation.status === 'CONFIRMED' ? 'Đã xác nhận' : 'Chờ duyệt'}</span>
            </div>
          </li>
        ))}
      </ul>
      <div className="account-actions">
        <button ref={closeButton} type="button" className="account-button account-button--primary" onClick={dismiss}>Đóng</button>
      </div>
    </dialog>
  )
}
