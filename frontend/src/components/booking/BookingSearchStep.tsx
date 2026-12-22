import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { findAvailability, type Availability, type BookingSearch } from '../../api/bookingApi'
import { listAreas, type FloorArea } from '../../api/floorApi'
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
    <form className="flex flex-col gap-gutter-lg" aria-label="Tìm bàn trống" onSubmit={submit}>
      <p className="rounded-xl bg-light-surface-container-low border border-[#E2D6C3] px-3.5 py-2.5 text-body-sm text-light-on-surface-variant m-0">
        Giờ phục vụ 10:00–20:00 theo khung 30 phút. Vui lòng đặt trước tối thiểu 120 phút (trong vòng 30 ngày tới).
      </p>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
        <AccountField
          label="Ngày đến"
          type="date"
          name="date"
          min={today}
          required
          defaultValue={previous?.date ?? today}
          disabled={busy}
        />
        <AccountField
          label="Giờ đến (bước 30 phút)"
          type="time"
          name="time"
          step={1800}
          required
          defaultValue={previous?.time ?? ''}
          disabled={busy}
        />
        <AccountField
          label="Số khách (1–20)"
          type="number"
          name="partySize"
          min={1}
          max={20}
          step={1}
          defaultValue={previous?.partySize ?? 2}
          required
          disabled={busy}
        />
        <div className="flex flex-col gap-1.5">
          <label htmlFor={areaField} className="font-label text-label-md text-light-on-surface">
            Khu vực (tùy chọn)
          </label>
          <select
            id={areaField}
            value={area}
            disabled={busy}
            onChange={(event) => setArea(event.currentTarget.value)}
            className="w-full min-h-[44px] rounded-xl border border-light-outline-variant bg-light-surface-container-lowest px-3 py-2 text-body-md text-light-on-surface"
          >
            <option value="">Tất cả khu vực</option>
            {areas.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
      </div>

      {areaError && (
        <div className="flex flex-wrap items-center gap-2">
          <AccountFeedback error={areaError} />
          <button
            className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
            type="button"
            onClick={() => {
              setAreaError('')
              setRetry((value) => value + 1)
            }}
          >
            Tải lại khu vực
          </button>
        </div>
      )}

      <AccountFeedback error={error} />

      <div className="flex justify-end pt-gutter-sm border-t border-light-outline-variant">
        <button
          className="min-h-[44px] px-gutter-lg py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 cursor-pointer disabled:opacity-60"
          type="submit"
          disabled={busy}
        >
          {busy ? 'Đang tìm bàn…' : 'Tìm bàn trống →'}
        </button>
      </div>
    </form>
  )
}
