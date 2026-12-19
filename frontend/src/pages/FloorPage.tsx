import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from 'react-router'
import { listAreas, listTables } from '../api/floorApi'
import type { DiningTable, FloorArea } from '../api/floorApi'
import { AccountField, AccountFeedback } from '../components/account/AccountFields'
import { floorError } from '../utils/floor'

type FloorData = { areas: FloorArea[]; tables: DiningTable[] }

export default function FloorPage() {
  const [area, setArea] = useState('')
  const [capacity, setCapacity] = useState('')
  const [query, setQuery] = useState({ areaId: '', minCapacity: '' })
  const [data, setData] = useState<FloorData | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const { areaId, minCapacity } = query

  useEffect(() => {
    const { areaId, minCapacity } = query
    const controller = new AbortController()
    const filters = {
      areaId: areaId ? Number(areaId) : undefined,
      minCapacity: minCapacity ? Number(minCapacity) : undefined,
    }
    void Promise.all([listAreas(controller.signal), listTables(filters, controller.signal)]).then(
      ([areas, tables]) => {
        if (controller.signal.aborted) return
        setData({ areas, tables })
        setLoading(false)
      },
      (cause: unknown) => {
        if (controller.signal.aborted) return
        setError(floorError(cause, 'Không thể tải khu vực và bàn.'))
        setLoading(false)
      },
    )
    return () => controller.abort()
  }, [query])

  function load(nextAreaId: string, nextCapacity: string) {
    setLoading(true)
    setError('')
    setQuery({ areaId: nextAreaId, minCapacity: nextCapacity })
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    load(area, capacity)
  }

  const visibleAreas = data?.areas.filter((item) => !areaId || item.id === Number(areaId)) ?? []
  const tablesByArea = new Map<number, DiningTable[]>()
  for (const table of data?.tables ?? []) {
    const group = tablesByArea.get(table.areaId)
    if (group) group.push(table)
    else tablesByArea.set(table.areaId, [table])
  }
  const tableCount = data?.tables.length ?? 0

  return (
    <section className="floor-page" aria-labelledby="floor-title">
      <h1 id="floor-title">Khu vực và bàn</h1>
      <form className="account-card floor-filters" aria-label="Bộ lọc bàn" onSubmit={applyFilters}>
        <div className="account-field">
          <label htmlFor="floor-area-filter">Khu vực</label>
          <select id="floor-area-filter" value={area} onChange={(event) => setArea(event.currentTarget.value)}>
            <option value="">Tất cả khu vực</option>
            {data?.areas.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>
        <AccountField label="Sức chứa tối thiểu" type="number" min={1} max={20} step={1}
          value={capacity} onChange={(event) => setCapacity(event.currentTarget.value)} />
        <div className="account-actions">
          <button type="submit" className="account-button account-button--primary">Lọc bàn</button>
          <button type="button" className="account-button" onClick={() => {
            setArea('')
            setCapacity('')
            load('', '')
          }}>Đặt lại</button>
        </div>
      </form>
      <div className="floor-results" aria-busy={loading}>
        {loading ? <p role="status">Đang tải khu vực và bàn…</p> : null}
        {error && (
          <div>
            <AccountFeedback error={error} />
            <button type="button" className="account-button" onClick={() => load(areaId, minCapacity)}>Thử lại</button>
          </div>
        )}
        {data && !loading && !error && (
          <>
            <p role="status">{tableCount ? `${tableCount} bàn phù hợp.` : 'Không có bàn phù hợp.'}</p>
            {visibleAreas.map((item) => {
              const areaTables = tablesByArea.get(item.id) ?? []
              return (
                <section key={item.id} className="account-card floor-area" aria-labelledby={`floor-area-${item.id}`}>
                  <div className="floor-area-head">
                    <div>
                      <h2 id={`floor-area-${item.id}`}>{item.name}</h2>
                      {item.description && <p>{item.description}</p>}
                    </div>
                    <div className="floor-area-meta">
                      <span className="floor-status">{areaTables.length} bàn</span>
                      {areaTables.length > 0 && (
                        <Link className="account-button" to="/booking" state={{ bookingPrefill: { areaId: item.id } }}>
                          Đặt khu vực này
                        </Link>
                      )}
                    </div>
                  </div>
                  {areaTables.length ? (
                    <ul className="floor-table-grid" aria-label={`Bàn tại ${item.name}`}>
                      {areaTables.map((table) => (
                        <li key={table.id}><strong>Bàn {table.code}</strong><span>Sức chứa {table.capacity} khách</span></li>
                      ))}
                    </ul>
                  ) : <p className="account-muted">Chưa có bàn phù hợp trong khu vực này.</p>}
                </section>
              )
            })}
          </>
        )}
      </div>
      <div className="account-actions floor-cta">
        <Link className="account-button account-button--primary" to="/booking">Đặt bàn ngay</Link>
        <Link className="account-button" to="/menu">Xem thực đơn</Link>
      </div>
    </section>
  )
}
