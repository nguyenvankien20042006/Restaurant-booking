import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { listAreas, type FloorArea } from '../api/floorApi'
import { listStaffReservations, type StaffReservationPage } from '../api/staffReservationsApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { ReservationStatusBadge } from '../components/booking/ReservationStatusBadge'
import { bookingDateTime, bookingError, reservationStatuses, restaurantDate } from '../utils/booking'

type Filters = { date: string; status: string; areaId: string; keyword: string }

export default function StaffReservationsPage() {
  const [params, setParams] = useSearchParams()
  const [areas, setAreas] = useState<FloorArea[]>([])
  const [areaError, setAreaError] = useState('')
  const [areaAttempt, setAreaAttempt] = useState(0)
  const [draft, setDraft] = useState<{ query: string; values: Filters } | null>(null)
  const query = params.toString()
  const fields = draft?.query === query ? draft.values : {
    date: params.get('date') ?? restaurantDate(),
    status: params.get('status') ?? '',
    areaId: params.get('areaId') ?? '',
    keyword: params.get('keyword') ?? '',
  }

  useEffect(() => {
    const controller = new AbortController()
    void listAreas(controller.signal).then(
      (rows) => { if (!controller.signal.aborted) setAreas(rows) },
      (cause: unknown) => {
        if (!controller.signal.aborted) setAreaError(bookingError(cause, 'Không thể tải khu vực.'))
      },
    )
    return () => controller.abort()
  }, [areaAttempt])

  function filter(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const next = new URLSearchParams()
    for (const [key, value] of new FormData(event.currentTarget)) {
      const text = String(value).trim()
      if (text) next.set(key, text)
    }
    setParams(next)
  }

  function edit(field: keyof Filters, value: string) {
    setDraft({ query, values: { ...fields, [field]: value } })
  }

  return (
    <section className="flex flex-col gap-gutter-md" aria-labelledby="staff-orders-title">
      {/* Header + Filters Card */}
      <section
        className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md flex flex-col gap-gutter-md"
        aria-labelledby="staff-list-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-gutter-sm">
          <div>
            <h1 id="staff-orders-title" className="font-headline text-headline-lg-mobile md:text-headline-lg leading-tight m-0 text-light-on-surface">
              Quản lý đơn đặt bàn trong ngày
            </h1>
            <p id="staff-list-title" className="text-body-sm text-light-on-surface-variant m-0 mt-1">
              Mặc định ngày hiện tại, sắp giờ hẹn tăng dần, tối đa 20 đơn mỗi trang.
            </p>
          </div>
          <Link
            to="/staff/check-in"
            className="min-h-[40px] inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-sm no-underline shadow-sm"
          >
            <span className="material-symbols-outlined text-title-sm" aria-hidden="true">qr_code_scanner</span>
            <span>Tra cứu Check-in</span>
          </Link>
        </div>

        <form
          className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-gutter-sm pt-gutter-sm border-t border-light-outline-variant items-end"
          aria-label="Bộ lọc đơn đặt bàn"
          onSubmit={filter}
        >
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Mã đơn, tên hoặc SĐT</span>
            <input
              type="search"
              name="keyword"
              maxLength={255}
              placeholder="Tìm mã RB-001, tên, SĐT..."
              value={fields.keyword}
              onChange={(event) => edit('keyword', event.currentTarget.value)}
              className="w-full min-h-[42px] rounded-xl border border-light-outline-variant px-3 py-2 text-body-md bg-white"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Ngày đến</span>
            <input
              type="date"
              name="date"
              required
              min="1000-01-01"
              max="9999-12-31"
              value={fields.date}
              onChange={(event) => edit('date', event.currentTarget.value)}
              className="w-full min-h-[42px] rounded-xl border border-light-outline-variant px-3 py-2 font-mono text-mono-md bg-white"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Trạng thái</span>
            <select
              name="status"
              value={fields.status}
              onChange={(event) => edit('status', event.currentTarget.value)}
              className="w-full min-h-[42px] rounded-xl border border-light-outline-variant px-3 py-2 text-body-md bg-white"
            >
              <option value="">Tất cả trạng thái</option>
              {Object.entries(reservationStatuses).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Khu vực</span>
            <select
              name="areaId"
              value={fields.areaId}
              onChange={(event) => edit('areaId', event.currentTarget.value)}
              className="w-full min-h-[42px] rounded-xl border border-light-outline-variant px-3 py-2 text-body-md bg-white"
            >
              <option value="">Tất cả khu vực</option>
              {fields.areaId && !areas.some((area) => String(area.id) === fields.areaId) && (
                <option value={fields.areaId}>Khu vực #{fields.areaId}</option>
              )}
              {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
            </select>
          </label>

          <button
            className="min-h-[42px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer"
            type="submit"
          >
            Lọc đơn
          </button>
        </form>

        {areaError && (
          <div className="flex flex-wrap items-center gap-2">
            <AccountFeedback error={areaError} />
            <button
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer"
              type="button"
              onClick={() => {
                setAreaError('')
                setAreaAttempt((value) => value + 1)
              }}
            >
              Tải lại khu vực
            </button>
          </div>
        )}
      </section>

      <StaffOrders
        key={query}
        query={query}
        changePage={(page) => {
          const next = new URLSearchParams(query)
          next.set('page', String(page))
          setParams(next)
        }}
      />
    </section>
  )
}

function StaffOrders({ query, changePage }: { query: string; changePage: (page: number) => void }) {
  const [result, setResult] = useState<StaffReservationPage | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void listStaffReservations(new URLSearchParams(query), controller.signal).then(
      (response) => { if (!controller.signal.aborted) setResult(response) },
      (cause: unknown) => {
        if (!controller.signal.aborted) setError(bookingError(cause, 'Không thể tải đơn đặt bàn.'))
      },
    )
    return () => controller.abort()
  }, [attempt, query])

  if (error) {
    return (
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md flex flex-col items-start gap-2">
        <AccountFeedback error={error} />
        <button
          className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
          type="button"
          onClick={() => {
            setError('')
            setAttempt((value) => value + 1)
          }}
        >
          Thử lại
        </button>
      </div>
    )
  }

  if (!result) {
    return (
      <p className="text-body-md text-light-on-surface-variant m-0" role="status">
        Đang tải đơn đặt bàn…
      </p>
    )
  }

  return (
    <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm overflow-hidden">
      {result.items.length ? (
        <>
          <div className="hidden md:block overflow-x-auto" tabIndex={0} role="region" aria-label="Bảng đơn đặt bàn">
            <table className="w-full text-left border-collapse">
              <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                <tr>
                  <th scope="col" className="px-4 py-3 font-label text-label-md">Mã đơn</th>
                  <th scope="col" className="px-4 py-3 font-label text-label-md">Giờ đến</th>
                  <th scope="col" className="px-4 py-3 font-label text-label-md">Khách</th>
                  <th scope="col" className="px-4 py-3 font-label text-label-md">Khu vực và bàn</th>
                  <th scope="col" className="px-4 py-3 font-label text-label-md">Số khách</th>
                  <th scope="col" className="px-4 py-3 font-label text-label-md">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-light-outline-variant">
                {result.items.map((order) => (
                  <tr key={order.id} className="hover:bg-light-surface-container-low transition-colors">
                    <th scope="row" className="px-4 py-3 font-mono text-mono-md whitespace-nowrap">
                      <Link
                        to={`/staff/reservations/${order.id}${query ? '?' + query : ''}`}
                        className="text-light-primary font-semibold hover:underline no-underline"
                      >
                        {order.code}
                      </Link>
                    </th>
                    <td className="px-4 py-3 font-mono text-mono-sm tabular-nums whitespace-nowrap">
                      {bookingDateTime(order.startTime)}
                    </td>
                    <td className="px-4 py-3 text-body-md">
                      <span className="font-medium block text-light-on-surface">{order.contactName}</span>
                      <small className="font-mono text-body-sm text-light-on-surface-variant">{order.contactPhone}</small>
                    </td>
                    <td className="px-4 py-3 text-body-md whitespace-nowrap">
                      <span className="font-mono font-semibold text-light-on-surface block">{order.tableCode}</span>
                      <small className="text-body-sm text-light-on-surface-variant">{order.areaName}</small>
                    </td>
                    <td className="px-4 py-3 font-mono text-mono-sm tabular-nums">{order.partySize}</td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <ReservationStatusBadge status={order.status} />
                        {order.needsTableChange && (
                          <small className="px-2 py-0.5 rounded bg-light-error-container text-light-on-error-container font-label text-label-sm">
                            Cần đổi bàn
                          </small>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <ul className="md:hidden divide-y divide-light-outline-variant list-none pl-0 m-0" aria-label="Danh sách đơn đặt bàn trên di động">
            {result.items.map((order) => (
              <li key={order.id} className="p-3.5 flex flex-col gap-1.5">
                <div className="flex items-center justify-between gap-2">
                  <Link
                    className="font-mono text-title-md text-light-primary font-semibold no-underline"
                    to={`/staff/reservations/${order.id}${query ? '?' + query : ''}`}
                  >
                    {order.code}
                  </Link>
                  <ReservationStatusBadge status={order.status} />
                </div>
                <p className="font-mono text-body-sm text-light-on-surface-variant m-0 tabular-nums">
                  {bookingDateTime(order.startTime)} · Bàn {order.tableCode} ({order.areaName}) · {order.partySize} khách
                </p>
                <p className="text-body-md text-light-on-surface font-medium m-0">
                  {order.contactName} · <span className="font-mono text-body-sm">{order.contactPhone}</span>
                </p>
                {order.needsTableChange && (
                  <p className="px-2.5 py-1 rounded bg-light-error-container text-light-on-error-container font-label text-label-sm self-start m-0">
                    Cần đổi bàn
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="p-gutter-lg text-center">
          <p className="font-title text-title-md text-light-on-surface m-0" role="status">
            Không có đơn phù hợp.
          </p>
        </div>
      )}

      {(result.totalPages > 1 || result.page > 0) && (
        <nav
          className="px-4 py-2.5 border-t border-light-outline-variant bg-light-surface-container-low flex items-center justify-between text-body-sm text-light-on-surface-variant"
          aria-label="Phân trang đơn đặt bàn"
        >
          <button
            className="min-h-[38px] px-3 py-1 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm disabled:opacity-50 cursor-pointer"
            type="button"
            disabled={result.page === 0}
            onClick={() => changePage(result.page - 1)}
          >
            Trang trước
          </button>
          <span role="status">
            Trang {result.page + 1} / {Math.max(result.totalPages, result.page + 1)}
          </span>
          <button
            className="min-h-[38px] px-3 py-1 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm disabled:opacity-50 cursor-pointer"
            type="button"
            disabled={result.page + 1 >= result.totalPages}
            onClick={() => changePage(result.page + 1)}
          >
            Trang sau
          </button>
        </nav>
      )}
    </div>
  )
}
