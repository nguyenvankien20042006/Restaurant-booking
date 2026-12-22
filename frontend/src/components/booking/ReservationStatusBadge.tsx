import type { ReservationStatus } from '../../api/bookingApi'
import { reservationStatuses } from '../../utils/booking'

const STATUS_BADGE_CLASSES: Record<ReservationStatus, string> = {
  PENDING: 'bg-warning-container text-on-warning-container',
  CONFIRMED: 'bg-success-container text-on-success-container',
  CHECKED_IN: 'bg-info-container text-on-info-container',
  COMPLETED: 'bg-light-surface-container-high text-light-on-surface-variant',
  CANCELLED: 'bg-light-surface-container-high text-light-on-surface-variant',
  NO_SHOW: 'bg-light-error-container text-light-on-error-container',
}

export function ReservationStatusBadge({ status }: { status: ReservationStatus }) {
  return (
    <span
      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap inline-flex items-center ${STATUS_BADGE_CLASSES[status]}`}
      data-status={status}
    >
      {reservationStatuses[status]}
    </span>
  )
}
