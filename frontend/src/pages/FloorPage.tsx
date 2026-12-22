import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { listAreas, listTables, type DiningTable, type FloorArea } from '../api/floorApi'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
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
  }, [areaId, minCapacity])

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
    <section className="flex flex-col gap-gutter-lg" aria-labelledby="floor-title">
      {/* Atmospheric Banner */}
      <div className="relative rounded-2xl overflow-hidden shadow-md border border-white/20 bg-[#1B2E22]">
        <img
          src="/images/hero_nha_hang_moc.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#13261B]/90 via-[#1D2D21]/85 to-[#2F4F3B]/80" />
        <div className="relative z-10 p-5 md:p-6 flex flex-wrap items-center justify-between gap-gutter-md text-white">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 font-label text-label-sm mb-2">
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                deck
              </span>
              Sân vườn · Trong nhà · Phòng VIP
            </span>
            <h1 id="floor-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-white m-0">
              Khu vực và bàn
            </h1>
            <p className="font-body text-body-md text-emerald-100/90 m-0 mt-1">
              Khám phá không gian bàn theo sức chứa và chọn khu vực phù hợp trước khi đặt chỗ.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/menu"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-label text-label-md no-underline transition"
            >
              Xem thực đơn
            </Link>
            <Link
              to="/booking"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#1E140B] font-label text-label-lg no-underline shadow-md transition"
            >
              Đặt bàn ngay
            </Link>
          </div>
        </div>
      </div>

      {/* Filters */}
      <form
        className="bg-white/95 backdrop-blur-sm border border-[#E2D6C3] rounded-2xl p-gutter-md shadow-sm grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end"
        aria-label="Bộ lọc bàn"
        onSubmit={applyFilters}
      >
        <div className="md:col-span-4 flex flex-col gap-1.5">
          <label htmlFor="floor-area-filter" className="font-label text-label-md text-light-on-surface">
            Khu vực
          </label>
          <select
            id="floor-area-filter"
            value={area}
            onChange={(event) => setArea(event.currentTarget.value)}
            className="w-full min-h-[44px] rounded-xl border border-light-outline-variant bg-white px-3 py-2 text-body-md text-light-on-surface"
          >
            <option value="">Tất cả khu vực</option>
            {data?.areas.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </div>

        <div className="md:col-span-4">
          <AccountField
            label="Sức chứa tối thiểu"
            type="number"
            min={1}
            max={20}
            step={1}
            placeholder="Ví dụ: 4"
            value={capacity}
            onChange={(event) => setCapacity(event.currentTarget.value)}
          />
        </div>

        <div className="md:col-span-4 flex flex-wrap items-center gap-2">
          <button
            type="submit"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer"
          >
            Lọc bàn
          </button>
          <button
            type="button"
            className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
            onClick={() => {
              setArea('')
              setCapacity('')
              load('', '')
            }}
          >
            Đặt lại
          </button>
        </div>
      </form>

      <div className="flex flex-col gap-gutter-md" aria-busy={loading}>
        {loading ? (
          <p className="text-body-md text-light-on-surface-variant m-0" role="status">
            Đang tải khu vực và bàn…
          </p>
        ) : null}

        {error && (
          <div className="flex flex-col gap-2 items-start">
            <AccountFeedback error={error} />
            <button
              type="button"
              className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
              onClick={() => load(areaId, minCapacity)}
            >
              Thử lại
            </button>
          </div>
        )}

        {data && !loading && !error && (
          <>
            <p className="font-label text-label-md text-light-on-surface-variant m-0" role="status">
              {tableCount ? `${tableCount} bàn phù hợp.` : 'Không có bàn phù hợp.'}
            </p>

            {visibleAreas.map((item) => {
              const areaTables = tablesByArea.get(item.id) ?? []
              return (
                <section
                  key={item.id}
                  className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-lg flex flex-col gap-gutter-md"
                  aria-labelledby={`floor-area-${item.id}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-gutter-md border-b border-light-outline-variant pb-3">
                    <div>
                      <h2 id={`floor-area-${item.id}`} className="font-headline text-headline-md text-light-on-surface m-0">
                        {item.name}
                      </h2>
                      {item.description && (
                        <p className="text-body-sm text-light-on-surface-variant m-0 mt-0.5">{item.description}</p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm">
                        {areaTables.length} bàn
                      </span>
                      {areaTables.length > 0 && (
                        <Link
                          className="min-h-[40px] inline-flex items-center px-3.5 py-1.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-sm no-underline hover:opacity-95"
                          to="/booking"
                          state={{ bookingPrefill: { areaId: item.id } }}
                        >
                          Đặt khu vực này →
                        </Link>
                      )}
                    </div>
                  </div>

                  {areaTables.length ? (
                    <ul
                      className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-gutter-sm list-none pl-0 m-0"
                      aria-label={`Bàn tại ${item.name}`}
                    >
                      {areaTables.map((table) => (
                        <li
                          key={table.id}
                          className="rounded-xl border border-[#E2D6C3] bg-light-surface-container-low p-3 flex flex-col gap-1"
                        >
                          <strong className="font-mono text-title-md text-light-primary">Bàn {table.code}</strong>
                          <span className="text-body-sm text-light-on-surface-variant">Sức chứa {table.capacity} khách</span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-body-sm text-light-on-surface-variant m-0">Chưa có bàn phù hợp trong khu vực này.</p>
                  )}
                </section>
              )
            })}
          </>
        )}
      </div>
    </section>
  )
}
