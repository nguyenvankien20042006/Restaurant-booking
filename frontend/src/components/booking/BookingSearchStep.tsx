import { useEffect, useId, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { findAvailability } from '../../api/bookingApi'
import type { Availability, BookingSearch } from '../../api/bookingApi'
import { listAreas } from '../../api/floorApi'
import type { FloorArea } from '../../api/floorApi'
import { bookingError, restaurantDate } from '../../utils/booking'
import { AccountFeedback, AccountField } from '../account/AccountFields'

export function BookingSearchStep({ previous, found }: {
  previous: Partial<BookingSearch> | null | undefined
  found: (search: BookingSearch, result: Availability) => void
}) {
  const areaField = useId()
  const searchRequest = useRef<AbortController | null>(null)
  const [areas, setAreas] = useState<FloorArea[]>([])
  const [areaError, setAreaError] = useState('')
  const [retry, setRetry] = useState(0)
  const [area, setArea] = useState(previous?.areaId?.toString() ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const today = restaurantDate()

  useEffect(() => {
    const controller = new AbortController()
    void listAreas(controller.signal).then(
      (result) => {
        if (!controller.signal.aborted) {
          setAreas(result)
          setArea((selected) => result.some((item) => String(item.id) === selected) ? selected : '')
        }
      },
      (cause: unknown) => {
        if (!controller.signal.aborted) setAreaError(bookingError(cause, 'Không thể tải danh sách khu vực.'))
      },
    )
    return () => controller.abort()
  }, [retry])

  useEffect(() => () => searchRequest.current?.abort(), [])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (searchRequest.current) return
    const form = new FormData(event.currentTarget)
    const search = {
      date: String(form.get('date')),
      time: String(form.get('time')),
      partySize: Number(form.get('partySize')),
      areaId: area ? Number(area) : undefined,
    }
    const controller = new AbortController()
    searchRequest.current = controller
    setError('')
    setBusy(true)
    try {
      const result = await findAvailability(search, controller.signal)
      if (!controller.signal.aborted) found(search, result)
    } catch (cause) {
      if (!controller.signal.aborted) setError(bookingError(cause, 'Không thể tìm bàn. Vui lòng thử lại.'))
    } finally {
      searchRequest.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <form className="account-form" aria-label="Tìm bàn trống" onSubmit={submit}>
      <p className="booking-policy-note">
        Giờ phục vụ 10:00–20:00 theo khung 30 phút. Vui lòng đặt trước tối thiểu 120 phút (trong vòng 30 ngày tới).
      </p>
      <div className="booking-search-grid">
        <AccountField label="Ngày đến" type="date" name="date" min={today} required
          defaultValue={previous?.date ?? today} disabled={busy} />
        <AccountField label="Giờ đến" type="time" name="time" step={1800} required
          defaultValue={previous?.time ?? ''} disabled={busy} />
        <AccountField label="Số khách" name="partySize" type="number" min={1} max={20} step={1}
          defaultValue={previous?.partySize ?? 2} required disabled={busy} />
        <div className="account-field">
          <label htmlFor={areaField}>Khu vực</label>
          <select id={areaField} value={area} disabled={busy}
            onChange={(event) => setArea(event.currentTarget.value)}>
            <option value="">Tất cả khu vực</option>
            {areas.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
      </div>
      {areaError && (
        <div className="account-actions">
          <AccountFeedback error={areaError} />
          <button className="account-button" type="button" onClick={() => {
            setAreaError('')
            setRetry((value) => value + 1)
          }}>Tải lại khu vực</button>
        </div>
      )}
      <AccountFeedback error={error} />
      <div className="account-actions">
        <button className="account-button account-button--primary" type="submit" disabled={busy}>
          {busy ? 'Đang tìm bàn…' : 'Tìm bàn'}
        </button>
      </div>
    </form>
  )
}
