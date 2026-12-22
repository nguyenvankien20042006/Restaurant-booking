import { useEffect, useRef, useState } from 'react'
import {
  changeTableStatus,
  deleteArea,
  deleteTable,
  listAdminAreas,
  listAdminTables,
  saveArea,
  saveTable,
  type AffectedReservation,
  type DiningTable,
  type FloorArea,
} from '../api/floorApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { AffectedReservationsDialog } from '../components/floor/AffectedReservationsDialog'
import { AreaForm, TableForm } from '../components/floor/FloorForms'
import { floorError } from '../utils/floor'

type FloorData = { areas: FloorArea[]; tables: DiningTable[] }
type Editor = { type: 'area'; area?: FloorArea } | { type: 'table'; table?: DiningTable }
type Impact = { code: string; reservations: AffectedReservation[] }

function upsert<T extends { id: number }>(items: T[], saved: T) {
  return items.some((item) => item.id === saved.id)
    ? items.map((item) => item.id === saved.id ? saved : item)
    : [...items, saved]
}

export default function AdminFloorPage() {
  const [data, setData] = useState<FloorData | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [impact, setImpact] = useState<Impact | null>(null)
  const statusTrigger = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([listAdminAreas(controller.signal), listAdminTables(controller.signal)]).then(
      ([areas, tables]) => {
        if (!controller.signal.aborted) setData({ areas, tables })
      },
      (cause: unknown) => {
        if (!controller.signal.aborted) setLoadError(floorError(cause, 'Không thể tải khu vực và bàn.'))
      },
    )
    return () => controller.abort()
  }, [attempt])

  function openEditor(next: Editor | null) {
    setError('')
    setNotice('')
    setEditor(next)
  }

  async function mutate<T>(request: () => Promise<T>, apply: (saved: T) => void, success: string) {
    if (busy) return
    setBusy(true)
    setError('')
    setNotice('')
    try {
      const saved = await request()
      apply(saved)
      setEditor(null)
      setNotice(success)
    } catch (cause) {
      setError(floorError(cause, 'Không thể lưu thay đổi. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  function updateAreas(update: (areas: FloorArea[]) => FloorArea[]) {
    setData((current) => current && { ...current, areas: update(current.areas) })
  }

  function updateTables(update: (tables: DiningTable[]) => DiningTable[]) {
    setData((current) => current && { ...current, tables: update(current.tables) })
  }

  function toggle(table: DiningTable, trigger: HTMLButtonElement) {
    const inactive = table.status === 'ACTIVE'
    statusTrigger.current = trigger
    void mutate(
      () => changeTableStatus(table.id, inactive ? 'INACTIVE' : 'ACTIVE'),
      ({ table: saved, affectedReservations }) => {
        updateTables((tables) => upsert(tables, saved))
        if (affectedReservations.length) setImpact({ code: saved.code, reservations: affectedReservations })
      },
      inactive ? `Đã ngừng sử dụng bàn ${table.code}.` : `Đã đưa bàn ${table.code} vào sử dụng.`,
    )
  }

  function dismissImpact() {
    setImpact(null)
    requestAnimationFrame(() => statusTrigger.current?.focus())
  }

  const areas = data?.areas.slice().sort((first, second) => first.sortOrder - second.sortOrder || first.id - second.id) ?? []
  const tables = data?.tables.slice().sort((first, second) => first.code.localeCompare(second.code)) ?? []
  const areaNames = new Map(areas.map((area) => [area.id, area.name]))
  const hasActiveArea = areas.some((area) => area.active)
  const disableActions = busy || editor !== null

  return (
    <section className="flex flex-col gap-gutter-md" aria-labelledby="admin-floor-title">
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md">
        <h1 id="admin-floor-title" className="font-headline text-headline-lg-mobile md:text-headline-lg m-0 text-light-on-surface">
          Quản lý Khu vực &amp; Bàn
        </h1>
        <p className="text-body-sm text-light-on-surface-variant m-0 mt-1">
          Thêm, sửa, xóa khu vực và bàn. Ngừng sử dụng bàn gắn cờ “Cần đổi bàn” cho đơn tương lai.
        </p>
      </div>

      <AccountFeedback message={notice} error={editor ? undefined : error} />

      {loadError && (
        <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl p-gutter-md flex flex-col items-start gap-2">
          <AccountFeedback error={loadError} />
          <button
            type="button"
            className="min-h-[40px] px-4 py-1.5 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
            onClick={() => {
              setLoadError('')
              setAttempt((value) => value + 1)
            }}
          >
            Thử lại
          </button>
        </div>
      )}

      {!data && !loadError && <p className="text-body-md text-light-on-surface-variant m-0" role="status">Đang tải khu vực và bàn…</p>}

      {data && (
        <div className="flex flex-col gap-gutter-md">
          {/* Areas Section */}
          <section
            className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm overflow-hidden"
            aria-labelledby="admin-areas-title"
          >
            <header className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2">
              <h2 id="admin-areas-title" className="font-title text-title-md m-0 text-light-on-surface">
                Khu vực phục vụ
              </h2>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-xl border border-light-primary text-light-primary font-label text-label-sm hover:bg-light-primary-container/25 cursor-pointer disabled:opacity-50"
                disabled={disableActions}
                onClick={() => openEditor({ type: 'area' })}
              >
                + Thêm khu vực
              </button>
            </header>

            {editor?.type === 'area' && (
              <div className="p-gutter-md border-b border-light-outline-variant bg-light-surface-container-low/50">
                <AreaForm
                  area={editor.area}
                  busy={busy}
                  error={error}
                  cancel={() => openEditor(null)}
                  save={(write) =>
                    void mutate(
                      () => saveArea(write, editor.area?.id),
                      (saved) => updateAreas((current) => upsert(current, saved)),
                      'Đã lưu khu vực.',
                    )
                  }
                />
              </div>
            )}

            {areas.length ? (
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="admin-areas-title">
                <table className="w-full text-left border-collapse" aria-labelledby="admin-areas-title">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Tên khu vực</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Thứ tự</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Trạng thái</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {areas.map((area) => (
                      <tr key={area.id} className="hover:bg-light-surface-container-low transition-colors">
                        <th scope="row" className="px-4 py-3 text-left">
                          <span className="font-title text-title-sm text-light-on-surface block">{area.name}</span>
                          {area.description && (
                            <span className="text-body-sm text-light-on-surface-variant font-normal">{area.description}</span>
                          )}
                        </th>
                        <td className="px-4 py-3 font-mono text-mono-sm">{area.sortOrder}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                              area.active
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-light-surface-container-high text-light-on-surface-variant'
                            }`}
                            data-active={area.active}
                          >
                            {area.active ? 'Hoạt động' : 'Ngừng hoạt động'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap gap-1.5 justify-end">
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                              disabled={disableActions}
                              aria-label={`Sửa khu vực ${area.name}`}
                              onClick={() => openEditor({ type: 'area', area })}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg border border-light-error/50 text-light-error bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                              disabled={disableActions}
                              aria-label={`Xóa khu vực ${area.name}`}
                              onClick={() => {
                                if (window.confirm(`Xóa khu vực “${area.name}”?`)) {
                                  void mutate(
                                    () => deleteArea(area.id),
                                    () => updateAreas((current) => current.filter((item) => item.id !== area.id)),
                                    'Đã xóa khu vực.',
                                  )
                                }
                              }}
                            >
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-4 text-body-sm text-light-on-surface-variant m-0">Chưa có khu vực.</p>
            )}
          </section>

          {/* Tables Section */}
          <section
            className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm overflow-hidden"
            aria-labelledby="admin-tables-title"
          >
            <header className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2">
              <h2 id="admin-tables-title" className="font-title text-title-md m-0 text-light-on-surface">
                Danh sách bàn
              </h2>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-sm hover:opacity-95 shadow-sm cursor-pointer disabled:opacity-50"
                disabled={disableActions || !hasActiveArea}
                onClick={() => openEditor({ type: 'table' })}
              >
                + Thêm bàn
              </button>
            </header>

            {!hasActiveArea && (
              <p className="p-4 text-body-sm text-light-on-surface-variant m-0">
                Thêm hoặc kích hoạt một khu vực để tạo bàn.
              </p>
            )}

            {editor?.type === 'table' && (
              <div className="p-gutter-md border-b border-light-outline-variant bg-light-surface-container-low/50">
                <TableForm
                  table={editor.table}
                  areas={areas}
                  busy={busy}
                  error={error}
                  cancel={() => openEditor(null)}
                  save={(write) =>
                    void mutate(
                      () => saveTable(write, editor.table?.id),
                      (saved) => updateTables((current) => upsert(current, saved)),
                      'Đã lưu bàn.',
                    )
                  }
                />
              </div>
            )}

            {tables.length ? (
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="admin-tables-title">
                <table className="w-full text-left border-collapse" aria-labelledby="admin-tables-title">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Mã bàn</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Khu vực</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Sức chứa</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Tọa độ</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Trạng thái</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {tables.map((table) => (
                      <tr key={table.id} className="hover:bg-light-surface-container-low transition-colors">
                        <th scope="row" className="px-4 py-3 text-left font-mono text-mono-md text-light-primary">
                          {table.code}
                          {table.note && (
                            <span className="font-body text-body-sm text-light-on-surface-variant block font-normal">
                              {table.note}
                            </span>
                          )}
                        </th>
                        <td className="px-4 py-3 text-body-md">{areaNames.get(table.areaId) ?? '—'}</td>
                        <td className="px-4 py-3 font-mono text-mono-sm">{table.capacity} khách</td>
                        <td className="px-4 py-3 font-mono text-body-sm text-light-on-surface-variant">
                          {table.positionX === null && table.positionY === null
                            ? '—'
                            : `X ${table.positionX ?? '—'}, Y ${table.positionY ?? '—'}`}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                              table.status === 'ACTIVE'
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-light-surface-container-high text-light-on-surface-variant'
                            }`}
                            data-active={table.status === 'ACTIVE'}
                          >
                            {table.status === 'ACTIVE' ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex flex-wrap gap-1.5 justify-end">
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                              disabled={disableActions}
                              aria-label={`Sửa bàn ${table.code}`}
                              onClick={() => openEditor({ type: 'table', table })}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                              disabled={disableActions}
                              aria-label={table.status === 'ACTIVE' ? `Ngừng sử dụng bàn ${table.code}` : `Kích hoạt bàn ${table.code}`}
                              onClick={(event) => toggle(table, event.currentTarget)}
                            >
                              {table.status === 'ACTIVE' ? 'Ngừng sử dụng' : 'Kích hoạt'}
                            </button>
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg border border-light-error/50 text-light-error bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                              disabled={disableActions}
                              aria-label={`Xóa bàn ${table.code}`}
                              onClick={() => {
                                if (window.confirm(`Xóa bàn “${table.code}”?`)) {
                                  void mutate(
                                    () => deleteTable(table.id),
                                    () => updateTables((current) => current.filter((item) => item.id !== table.id)),
                                    'Đã xóa bàn.',
                                  )
                                }
                              }}
                            >
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="p-4 text-body-sm text-light-on-surface-variant m-0">Chưa có bàn.</p>
            )}
          </section>
        </div>
      )}

      {impact && (
        <AffectedReservationsDialog
          code={impact.code}
          reservations={impact.reservations}
          dismiss={dismissImpact}
        />
      )}
    </section>
  )
}
