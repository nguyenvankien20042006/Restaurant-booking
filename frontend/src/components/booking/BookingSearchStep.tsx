import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { findAvailability, type Availability, type BookingSearch } from '../../api/bookingApi'
import { listAreas, type FloorArea } from '../../api/floorApi'
import { ApiRequestError } from '../../api/httpClient'
import { bookingError, restaurantDate } from '../../utils/booking'
import { extractFieldErrors } from '../../utils/httpErrors'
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
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({})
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

  function clearFieldError(name: string) {
    setFieldErrors((current) => {
      if (!current[name]) return current
      const next = { ...current }
      delete next[name]
      return next
    })
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (searchRequest.current) return
    const form = new FormData(event.currentTarget)
    const date = String(form.get('date') ?? '').trim()
    const time = String(form.get('time') ?? '').trim()
    const rawPartySize = String(form.get('partySize') ?? '').trim()
    const partySize = Number(rawPartySize)
    const nextFieldErrors: Record<string, string> = {}
    if (!date) nextFieldErrors.date = 'Vui lòng chọn ngày đến.'
    else if (date < today) nextFieldErrors.date = 'Không thể chọn ngày trong quá khứ.'
    if (!time) nextFieldErrors.time = 'Vui lòng chọn giờ đến.'
    if (!rawPartySize || !Number.isInteger(partySize) || partySize < 1 || partySize > 20) {
      nextFieldErrors.partySize = 'Số khách phải là số nguyên từ 1 đến 20.'
    }
    if (Object.keys(nextFieldErrors).length > 0) {
      setFieldErrors(nextFieldErrors)
      setError('')
      return
    }
    const search = {
      date,
      time,
      partySize,
      areaId: area ? Number(area) : undefined,
    }
    const controller = new AbortController()
    searchRequest.current = controller
    setFieldErrors({})
    setError('')
    setBusy(true)
    try {
      const result = await findAvailability(search, controller.signal)
      if (!controller.signal.aborted) found(search, result)
    } catch (cause) {
      if (!controller.signal.aborted) {
        if (cause instanceof ApiRequestError) {
          const serverFields = extractFieldErrors(cause)
          if (Object.keys(serverFields).length > 0) {
            setFieldErrors(serverFields)
            setError('')
            return
          }
          if (cause.code === 'OUTSIDE_OPENING_HOURS' || cause.code === 'INVALID_TIME_STEP' || cause.code === 'BOOKING_LEAD_TIME_VIOLATION') {
            setFieldErrors({ time: bookingError(cause, 'Giờ đến chưa phù hợp.') })
            setError('')
            return
          }
          if (cause.code === 'BOOKING_TOO_FAR_AHEAD') {
            setFieldErrors({ date: bookingError(cause, 'Ngày đến chưa phù hợp.') })
            setError('')
            return
          }
        }
        setError(bookingError(cause, 'Không thể tìm bàn. Vui lòng thử lại.'))
      }
    } finally {
      searchRequest.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <form className="flex flex-col gap-gutter-lg" aria-label="Tìm bàn trống" noValidate onSubmit={submit}>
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
          error={fieldErrors.date}
          onChange={() => clearFieldError('date')}
        />
        <AccountField
          label="Giờ đến (bước 30 phút)"
          type="time"
          name="time"
          step={1800}
          required
          defaultValue={previous?.time ?? ''}
          disabled={busy}
          error={fieldErrors.time}
          onChange={() => clearFieldError('time')}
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
          error={fieldErrors.partySize}
          onChange={() => clearFieldError('partySize')}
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
