import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { getFloorMap, type FloorMap, type FloorMapTable, type FloorSlot } from '../api/staffReservationsApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { bookingDateTime, bookingError } from '../utils/booking'

const tableStatuses: Record<FloorMapTable['status'], string> = {
  INACTIVE: 'Ngừng sử dụng',
  IN_SERVICE: 'Đang phục vụ',
  BOOKED: 'Đã đặt',
  FREE: 'Trống',
}

const tableCardStyle: Record<FloorMapTable['status'], { card: string; badge: string }> = {
  FREE: {
    card: 'border-success/40 bg-success-container/20',
    badge: 'bg-success-container text-on-success-container',
  },
  BOOKED: {
    card: 'border-warning/40 bg-warning-container/25',
    badge: 'bg-warning-container text-on-warning-container',
  },
  IN_SERVICE: {
    card: 'border-info/40 bg-info-container/25',
    badge: 'bg-info-container text-on-info-container',
  },
  INACTIVE: {
    card: 'border-light-outline-variant bg-light-surface-container-high/60 opacity-80',
    badge: 'bg-light-surface-container-high text-light-on-surface-variant',
  },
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
    <section className="flex flex-col gap-gutter-md" aria-labelledby="floor-map-title">
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
        <div>
          <h1 id="floor-map-title" className="font-headline text-headline-lg-mobile md:text-headline-lg m-0 text-light-on-surface">
            Sơ đồ bàn vận hành 30s
          </h1>
          <p className="text-body-sm text-light-on-surface-variant m-0 mt-1">
            Quy ước đặt bàn: giữ chỗ trước 60 phút, quá giờ +15 phút · Tự làm mới 30s.
          </p>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">Khu vực</span>
            <select
              value={filter}
              onChange={(event) => setAreaId(event.currentTarget.value)}
              className="min-h-[42px] rounded-xl border border-light-outline-variant bg-white px-3 py-1.5 text-body-md"
            >
              <option value="">Tất cả khu vực</option>
              {[...areas].map(([id, area]) => <option key={id} value={id}>{area.name}</option>)}
            </select>
          </label>
          <button
            className="min-h-[42px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white hover:bg-light-surface-container-low font-label text-label-md cursor-pointer"
            type="button"
            onClick={() => setRefresh((current) => current + 1)}
          >
            Làm mới
          </button>
        </div>
      </div>

      {/* Legend + Last update */}
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-3.5 flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-2 text-body-sm list-none pl-0 m-0" aria-label="Chú thích trạng thái bàn">
          <li className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label">{tableStatuses.FREE}</li>
          <li className="px-2.5 py-1 rounded-full bg-warning-container text-on-warning-container font-label">{tableStatuses.BOOKED}</li>
          <li className="px-2.5 py-1 rounded-full bg-info-container text-on-info-container font-label">{tableStatuses.IN_SERVICE}</li>
          <li className="px-2.5 py-1 rounded-full bg-light-surface-container-high text-light-on-surface-variant font-label">{tableStatuses.INACTIVE}</li>
        </ul>
        {snapshot && (
          <small className="font-mono text-mono-sm text-light-on-surface-variant">
            Cập nhật lúc <time dateTime={snapshot.at}>{bookingDateTime(snapshot.at)}</time>
          </small>
        )}
      </div>

      <AccountFeedback error={error} />
      {!snapshot && !error && <p className="text-body-md text-light-on-surface-variant m-0" role="status">Đang tải sơ đồ bàn…</p>}
      {snapshot && !shown.length && <p className="text-body-md text-light-on-surface-variant m-0" role="status">Chưa có bàn trong khu vực.</p>}

      {shown.map(([id, area]) => (
        <section
          key={id}
          className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md md:p-gutter-lg flex flex-col gap-gutter-md"
          aria-labelledby={`floor-area-${id}`}
        >
          <h2 id={`floor-area-${id}`} className="font-headline text-headline-md text-light-on-surface m-0">
            {area.name}
          </h2>
          <ul
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-gutter-md list-none pl-0 m-0"
            aria-label={`Bàn khu vực ${area.name}`}
          >
            {area.tables.map((table) => <TableCard key={table.id} table={table} />)}
          </ul>
        </section>
      ))}
    </section>
  )
}

function TableCard({ table }: { table: FloorMapTable }) {
  const style = tableCardStyle[table.status]
  return (
    <li
      className={`rounded-2xl border-2 p-4 flex flex-col gap-2 ${style.card}`}
      data-status={table.status}
      aria-label={`Bàn ${table.code}`}
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <strong className="font-mono text-title-lg text-light-on-surface">{table.code}</strong>
          <small className="text-body-sm text-light-on-surface-variant ml-2">{table.capacity} chỗ</small>
        </div>
        <span className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${style.badge}`}>
          {tableStatuses[table.status]}
        </span>
      </div>

      {table.current && (
        <p className="text-body-sm m-0 flex flex-wrap items-center gap-1.5">
          <SlotLink slot={table.current} />
          {table.current.status === 'PENDING' && (
            <span className="px-2 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-label-sm">
              Chờ duyệt
            </span>
          )}
        </p>
      )}

      {table.next && table.next.id !== table.nextConfirmedWarning?.id && (
        <p className="text-body-sm m-0 text-light-on-surface-variant">
          Lượt kế tiếp: <SlotLink slot={table.next} />
        </p>
      )}

      {table.nextConfirmedWarning && (
        <p className="p-2 rounded-xl bg-warning-container text-on-warning-container text-body-sm font-label m-0">
          Có lượt đã xác nhận trong 30 phút: <SlotLink slot={table.nextConfirmedWarning} />
        </p>
      )}
    </li>
  )
}

function SlotLink({ slot }: { slot: FloorSlot }) {
  return (
    <Link
      to={`/staff/reservations/${slot.id}?from=floor-map`}
      className="font-mono text-mono-sm text-light-primary font-semibold hover:underline"
    >
      {slot.code} · {bookingDateTime(slot.startTime)}
    </Link>
  )
}
