import type { ReservationStatus } from '../../api/bookingApi'
import { reservationStatuses } from '../../utils/booking'

export function ReservationStatusBadge({ status }: { status: ReservationStatus }) {
  return <span className="booking-status" data-status={status}>{reservationStatuses[status]}</span>
}
