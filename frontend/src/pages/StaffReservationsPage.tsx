import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { listAreas } from '../api/floorApi'
import type { FloorArea } from '../api/floorApi'
import { listStaffReservations } from '../api/staffReservationsApi'
import type { StaffReservationPage } from '../api/staffReservationsApi'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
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
    <section className="booking-page staff-reservations booking-stack" aria-labelledby="staff-orders-title">
      <header className="booking-heading">
        <h1 id="staff-orders-title">Quầy lễ tân</h1>
      </header>
      <section className="account-card booking-stack" aria-labelledby="staff-list-title">
        <h2 id="staff-list-title">Đơn đặt bàn</h2>
        <form className="staff-reservation-filters" aria-label="Bộ lọc đơn đặt bàn" onSubmit={filter}>
          <AccountField label="Ngày đến" type="date" name="date" required min="1000-01-01" max="9999-12-31"
            value={fields.date} onChange={(event) => edit('date', event.currentTarget.value)} />
          <label className="account-field">
            <span>Trạng thái</span>
            <select name="status" value={fields.status} onChange={(event) => edit('status', event.currentTarget.value)}>
              <option value="">Tất cả trạng thái</option>
              {Object.entries(reservationStatuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
          <label className="account-field">
            <span>Khu vực</span>
            <select name="areaId" value={fields.areaId} onChange={(event) => edit('areaId', event.currentTarget.value)}>
              <option value="">Tất cả khu vực</option>
              {fields.areaId && !areas.some((area) => String(area.id) === fields.areaId) && (
                <option value={fields.areaId}>Khu vực #{fields.areaId}</option>
              )}
              {areas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
            </select>
          </label>
          <AccountField label="Mã đơn, tên hoặc số điện thoại" type="search" name="keyword" maxLength={255}
            value={fields.keyword} onChange={(event) => edit('keyword', event.currentTarget.value)} />
          <button className="account-button account-button--primary" type="submit">Lọc đơn</button>
        </form>
        {areaError && (
          <div className="account-actions">
            <AccountFeedback error={areaError} />
            <button className="account-button" type="button" onClick={() => {
              setAreaError('')
              setAreaAttempt((value) => value + 1)
            }}>Tải lại khu vực</button>
          </div>
        )}
        <StaffOrders key={query} query={query} changePage={(page) => {
          const next = new URLSearchParams(query)
          next.set('page', String(page))
          setParams(next)
        }} />
      </section>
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
      <div className="account-actions">
        <AccountFeedback error={error} />
        <button className="account-button" type="button" onClick={() => {
          setError('')
          setAttempt((value) => value + 1)
        }}>Thử lại</button>
      </div>
    )
  }
  if (!result) return <p role="status">Đang tải đơn đặt bàn…</p>
  return (
    <>
      {result.items.length ? (
        <>
          <div className="staff-table-wrap" tabIndex={0} role="region" aria-label="Bảng đơn đặt bàn">
            <table className="staff-orders-table">
              <thead>
                <tr><th scope="col">Mã đơn</th><th scope="col">Giờ đến</th><th scope="col">Khách</th>
                  <th scope="col">Khu vực và bàn</th><th scope="col">Số khách</th><th scope="col">Trạng thái</th></tr>
              </thead>
              <tbody>
                {result.items.map((order) => (
                  <tr key={order.id}>
                    <th scope="row"><Link to={`/staff/reservations/${order.id}${query ? '?' + query : ''}`}>{order.code}</Link></th>
                    <td>{bookingDateTime(order.startTime)}</td>
                    <td>{order.contactName}<small>{order.contactPhone}</small></td>
                    <td>{order.tableCode}<small>{order.areaName}</small></td>
                    <td>{order.partySize}</td>
                    <td>
                      <ReservationStatusBadge status={order.status} />
                      {order.needsTableChange && <small className="staff-warning">Cần đổi bàn</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="staff-mobile-cards" aria-label="Danh sách đơn đặt bàn trên di động">
            {result.items.map((order) => (
              <li key={order.id} className="staff-mobile-card">
                <div className="staff-mobile-card-head">
                  <Link className="booking-code" to={`/staff/reservations/${order.id}${query ? '?' + query : ''}`}>{order.code}</Link>
                  <ReservationStatusBadge status={order.status} />
                </div>
                <p className="staff-mobile-card-meta">
                  {bookingDateTime(order.startTime)} · Bàn {order.tableCode} ({order.areaName}) · {order.partySize} khách
                </p>
                <p className="staff-mobile-card-contact">{order.contactName} · {order.contactPhone}</p>
                {order.needsTableChange && <p className="staff-warning">Cần đổi bàn</p>}
              </li>
            ))}
          </ul>
        </>
      ) : <p role="status">Không có đơn phù hợp.</p>}
      {(result.totalPages > 1 || result.page > 0) && (
        <nav className="booking-pagination" aria-label="Phân trang đơn đặt bàn">
          <button className="account-button" type="button" disabled={result.page === 0}
            onClick={() => changePage(result.page - 1)}>Trang trước</button>
          <span role="status">Trang {result.page + 1} / {Math.max(result.totalPages, result.page + 1)}</span>
          <button className="account-button" type="button" disabled={result.page + 1 >= result.totalPages}
            onClick={() => changePage(result.page + 1)}>Trang sau</button>
        </nav>
      )}
    </>
  )
}
