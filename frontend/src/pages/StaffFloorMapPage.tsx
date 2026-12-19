import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getFloorMap } from '../api/staffReservationsApi'
import type { FloorMap, FloorMapTable, FloorSlot } from '../api/staffReservationsApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { bookingDateTime, bookingError } from '../utils/booking'

const tableStatuses: Record<FloorMapTable['status'], string> = {
  INACTIVE: 'Ngừng sử dụng', IN_SERVICE: 'Đang phục vụ', BOOKED: 'Đã đặt', FREE: 'Trống',
}

const refreshMs = 30_000

export default function StaffFloorMapPage() {
  const [snapshot, setSnapshot] = useState<FloorMap | null>(null)
  const [areaId, setAreaId] = useState('')
  const [error, setError] = useState('')
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    let request: AbortController | undefined
    function load() {
      request?.abort()
      const controller = new AbortController()
      request = controller
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)])
      void getFloorMap(signal).then(
        (result) => {
          if (!controller.signal.aborted) {
            setSnapshot(result)
            setError('')
          }
        },
        (cause: unknown) => {
          if (!controller.signal.aborted) setError(bookingError(cause, 'Không thể làm mới sơ đồ bàn.'))
        },
      )
    }
    load()
    const timer = window.setInterval(load, refreshMs)
    return () => {
      window.clearInterval(timer)
      request?.abort()
    }
  }, [refresh])

  const areas = new Map<number, { name: string; tables: FloorMapTable[] }>()
  for (const table of snapshot?.tables ?? []) {
    const area = areas.get(table.areaId) ?? { name: table.areaName, tables: [] }
    area.tables.push(table)
    areas.set(table.areaId, area)
  }
  const filter = areaId && areas.has(Number(areaId)) ? areaId : ''
  const shown = [...areas].filter(([id]) => !filter || String(id) === filter)

  return (
    <section className="booking-page staff-reservations booking-stack" aria-labelledby="floor-map-title">
      <header className="booking-heading">
        <h1 id="floor-map-title">Sơ đồ bàn</h1>
      </header>
      <section className="account-card live-floor-toolbar" aria-label="Bộ lọc sơ đồ">
        <label className="account-field">
          <span>Khu vực</span>
          <select value={filter} onChange={(event) => setAreaId(event.currentTarget.value)}>
            <option value="">Tất cả khu vực</option>
            {[...areas].map(([id, area]) => <option key={id} value={id}>{area.name}</option>)}
          </select>
        </label>
        <div className="booking-stack live-floor-update">
          {snapshot && <small>Lần cập nhật <time dateTime={snapshot.at}>{bookingDateTime(snapshot.at)}</time></small>}
          <button className="account-button" type="button" onClick={() => setRefresh((current) => current + 1)}>Làm mới</button>
        </div>
      </section>
      <ul className="live-floor-legend" aria-label="Chú thích trạng thái bàn">
        <li data-status="FREE">{tableStatuses.FREE}</li>
        <li data-status="BOOKED">{tableStatuses.BOOKED}</li>
        <li data-status="IN_SERVICE">{tableStatuses.IN_SERVICE}</li>
        <li data-status="INACTIVE">{tableStatuses.INACTIVE}</li>
      </ul>
      <AccountFeedback error={error} />
      {!snapshot && !error && <p role="status">Đang tải sơ đồ bàn…</p>}
      {snapshot && !shown.length && <p role="status">Chưa có bàn trong khu vực.</p>}
      {shown.map(([id, area]) => (
        <section key={id} className="account-card booking-stack" aria-labelledby={`floor-area-${id}`}>
          <h2 id={`floor-area-${id}`}>{area.name}</h2>
          <ul className="live-floor-tables" aria-label={`Bàn khu vực ${area.name}`}>
            {area.tables.map((table) => <TableCard key={table.id} table={table} />)}
          </ul>
        </section>
      ))}
    </section>
  )
}

function TableCard({ table }: { table: FloorMapTable }) {
  return (
    <li className="live-floor-table" data-status={table.status} aria-label={`Bàn ${table.code}`}>
      <div className="booking-heading">
        <strong>{table.code}</strong>
        <small>{table.capacity} chỗ</small>
      </div>
      <span className="live-floor-badge">{tableStatuses[table.status]}</span>
      {table.current && (
        <p><SlotLink slot={table.current} />{table.current.status === 'PENDING' && <span className="live-floor-pending">Chờ duyệt</span>}</p>
      )}
      {table.next && table.next.id !== table.nextConfirmedWarning?.id && <p>Lượt kế tiếp <SlotLink slot={table.next} /></p>}
      {table.nextConfirmedWarning && (
        <p className="staff-warning">Có lượt đã xác nhận trong 30 phút <SlotLink slot={table.nextConfirmedWarning} /></p>
      )}
    </li>
  )
}

function SlotLink({ slot }: { slot: FloorSlot }) {
  return <Link to={`/staff/reservations/${slot.id}?from=floor-map`}>{slot.code} · {bookingDateTime(slot.startTime)}</Link>
}
