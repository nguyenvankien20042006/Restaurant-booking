import { useEffect, useRef, useState } from 'react'
import { changeTableStatus, deleteArea, deleteTable, listAdminAreas, listAdminTables, saveArea, saveTable } from '../api/floorApi'
import type { AffectedReservation, DiningTable, FloorArea } from '../api/floorApi'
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
    void mutate(() => changeTableStatus(table.id, inactive ? 'INACTIVE' : 'ACTIVE'), ({ table: saved, affectedReservations }) => {
      updateTables((tables) => upsert(tables, saved))
      if (affectedReservations.length) setImpact({ code: saved.code, reservations: affectedReservations })
    }, inactive ? `Đã ngừng sử dụng bàn ${table.code}.` : `Đã đưa bàn ${table.code} vào sử dụng.`)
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
    <section className="floor-page" aria-labelledby="admin-floor-title">
      <h1 id="admin-floor-title">Quản lý khu vực và bàn</h1>
      <AccountFeedback message={notice} error={editor ? undefined : error} />
      {loadError && (
        <div>
          <AccountFeedback error={loadError} />
          <button type="button" className="account-button" onClick={() => {
            setLoadError('')
            setAttempt((value) => value + 1)
          }}>Thử lại</button>
        </div>
      )}
      {!data && !loadError && <p role="status">Đang tải khu vực và bàn…</p>}
      {data && (
        <div className="floor-management">
          <section className="account-card" aria-labelledby="admin-areas-title">
            <header className="floor-section-heading">
              <h2 id="admin-areas-title">Khu vực</h2>
              <button type="button" className="account-button account-button--primary" disabled={disableActions}
                onClick={() => openEditor({ type: 'area' })}>Thêm khu vực</button>
            </header>
            {editor?.type === 'area' && (
              <AreaForm area={editor.area} busy={busy} error={error} cancel={() => openEditor(null)}
                save={(write) => void mutate(() => saveArea(write, editor.area?.id),
                  (saved) => updateAreas((current) => upsert(current, saved)), 'Đã lưu khu vực.')} />
            )}
            {areas.length ? (
              <div className="account-table-wrap" tabIndex={0} role="region" aria-labelledby="admin-areas-title">
                <table className="account-table" aria-labelledby="admin-areas-title">
                  <thead><tr><th scope="col">Tên</th><th scope="col">Thứ tự</th>
                    <th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
                  <tbody>{areas.map((area) => (
                    <tr key={area.id}>
                      <th scope="row">{area.name}
                        {area.description && <span className="account-table-email">{area.description}</span>}
                      </th>
                      <td>{area.sortOrder}</td>
                      <td><span className="floor-status" data-active={area.active}>
                        {area.active ? 'Hoạt động' : 'Ngừng hoạt động'}
                      </span></td>
                      <td><div className="account-actions">
                        <button type="button" className="account-button" disabled={disableActions} aria-label={`Sửa khu vực ${area.name}`}
                          onClick={() => openEditor({ type: 'area', area })}>Sửa</button>
                        <button type="button" className="account-button" disabled={disableActions} aria-label={`Xóa khu vực ${area.name}`}
                          onClick={() => {
                            if (window.confirm(`Xóa khu vực “${area.name}”?`)) {
                              void mutate(() => deleteArea(area.id),
                                () => updateAreas((current) => current.filter((item) => item.id !== area.id)), 'Đã xóa khu vực.')
                            }
                          }}>Xóa</button>
                      </div></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p>Chưa có khu vực.</p>}
          </section>
          <section className="account-card" aria-labelledby="admin-tables-title">
            <header className="floor-section-heading">
              <h2 id="admin-tables-title">Bàn</h2>
              <button type="button" className="account-button account-button--primary" disabled={disableActions || !hasActiveArea}
                onClick={() => openEditor({ type: 'table' })}>Thêm bàn</button>
            </header>
            {!hasActiveArea && <p>Thêm hoặc kích hoạt một khu vực để tạo bàn.</p>}
            {editor?.type === 'table' && (
              <TableForm table={editor.table} areas={areas} busy={busy} error={error} cancel={() => openEditor(null)}
                save={(write) => void mutate(() => saveTable(write, editor.table?.id),
                  (saved) => updateTables((current) => upsert(current, saved)), 'Đã lưu bàn.')} />
            )}
            {tables.length ? (
              <div className="account-table-wrap" tabIndex={0} role="region" aria-labelledby="admin-tables-title">
                <table className="account-table" aria-labelledby="admin-tables-title">
                  <thead><tr><th scope="col">Mã bàn</th><th scope="col">Khu vực</th><th scope="col">Sức chứa</th>
                    <th scope="col">Vị trí</th><th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
                  <tbody>{tables.map((table) => (
                    <tr key={table.id}>
                      <th scope="row">{table.code}
                        {table.note && <span className="account-table-email">{table.note}</span>}
                      </th>
                      <td>{areaNames.get(table.areaId) ?? '—'}</td>
                      <td>{table.capacity} khách</td>
                      <td>
                        {table.positionX === null && table.positionY === null
                          ? '—' : `X ${table.positionX ?? '—'}, Y ${table.positionY ?? '—'}`}
                      </td>
                      <td><span className="floor-status" data-active={table.status === 'ACTIVE'}>
                        {table.status === 'ACTIVE' ? 'Đang sử dụng' : 'Ngừng sử dụng'}
                      </span></td>
                      <td><div className="account-actions">
                        <button type="button" className="account-button" disabled={disableActions} aria-label={`Sửa bàn ${table.code}`}
                          onClick={() => openEditor({ type: 'table', table })}>Sửa</button>
                        <button type="button" className="account-button" disabled={disableActions}
                          aria-label={table.status === 'ACTIVE' ? `Ngừng sử dụng bàn ${table.code}` : `Kích hoạt bàn ${table.code}`}
                          onClick={(event) => toggle(table, event.currentTarget)}>
                          {table.status === 'ACTIVE' ? 'Ngừng sử dụng' : 'Kích hoạt'}
                        </button>
                        <button type="button" className="account-button" disabled={disableActions} aria-label={`Xóa bàn ${table.code}`}
                          onClick={() => {
                            if (window.confirm(`Xóa bàn “${table.code}”?`)) {
                              void mutate(() => deleteTable(table.id),
                                () => updateTables((current) => current.filter((item) => item.id !== table.id)), 'Đã xóa bàn.')
                            }
                          }}>Xóa</button>
                      </div></td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : <p>Chưa có bàn.</p>}
          </section>
        </div>
      )}
      {impact && <AffectedReservationsDialog code={impact.code} reservations={impact.reservations} dismiss={dismissImpact} />}
    </section>
  )
}
