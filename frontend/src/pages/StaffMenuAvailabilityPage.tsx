import { useEffect, useState } from 'react'
import { listStaffMenuItems, updateMenuAvailability } from '../api/menuApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { MenuAvailabilityBadge, MenuLoadError } from '../components/menu/MenuFields'
import type { MenuItem } from '../types/api'
import { availabilityLabels, menuError } from '../utils/menu'

export default function StaffMenuAvailabilityPage() {
  const [items, setItems] = useState<MenuItem[] | null>(null)
  const [loadError, setLoadError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [pending, setPending] = useState<number | null>(null)
  const [availabilityFilter, setAvailabilityFilter] = useState<'ALL' | 'AVAILABLE' | 'SOLD_OUT'>('ALL')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    void listStaffMenuItems(controller.signal).then((loaded) => {
      if (!controller.signal.aborted) setItems(loaded)
    }, (cause: unknown) => {
      if (!controller.signal.aborted) setLoadError(menuError(cause, 'Không thể tải danh sách món.'))
    })
    return () => controller.abort()
  }, [attempt])

  async function changeAvailability(item: MenuItem) {
    if (pending !== null) return
    setPending(item.id)
    setError('')
    setMessage('')
    try {
      const saved = await updateMenuAvailability(item.id, item.availability === 'AVAILABLE' ? 'SOLD_OUT' : 'AVAILABLE')
      setItems((current) => current?.map((entry) => entry.id === saved.id ? saved : entry) ?? null)
      setMessage(`${saved.nameVi} đã chuyển sang ${availabilityLabels[saved.availability]}.`)
    } catch (cause) {
      setError(menuError(cause, 'Không thể cập nhật tình trạng phục vụ.'))
    } finally {
      setPending(null)
    }
  }

  return (
    <section className="menu-page" aria-labelledby="staff-menu-title">
      <header className="account-page-heading">
        <h1 id="staff-menu-title">Tình trạng phục vụ</h1>
      </header>
      <AccountFeedback error={error} message={message} />
      {loadError && <MenuLoadError error={loadError} retry={() => {
        setLoadError('')
        setAttempt((value) => value + 1)
      }} />}
      {!items && !loadError && <p role="status">Đang tải món…</p>}
      {items?.length === 0 && <p role="status">Chưa có món để cập nhật.</p>}
      {!!items?.length && (() => {
        const availableCount = items.filter((item) => item.availability === 'AVAILABLE').length
        const soldOutCount = items.length - availableCount
        const shownItems = availabilityFilter === 'ALL'
          ? items
          : items.filter((item) => item.availability === availabilityFilter)
        return (
          <>
            <div className="menu-staff-filters" role="group" aria-label="Lọc tình trạng phục vụ">
              <button type="button"
                className={`account-button${availabilityFilter === 'ALL' ? ' account-button--primary' : ''}`}
                aria-pressed={availabilityFilter === 'ALL'}
                onClick={() => setAvailabilityFilter('ALL')}>
                Tất cả ({items.length})
              </button>
              <button type="button"
                className={`account-button${availabilityFilter === 'AVAILABLE' ? ' account-button--primary' : ''}`}
                aria-pressed={availabilityFilter === 'AVAILABLE'}
                onClick={() => setAvailabilityFilter('AVAILABLE')}>
                Còn món ({availableCount})
              </button>
              <button type="button"
                className={`account-button${availabilityFilter === 'SOLD_OUT' ? ' account-button--primary' : ''}`}
                aria-pressed={availabilityFilter === 'SOLD_OUT'}
                onClick={() => setAvailabilityFilter('SOLD_OUT')}>
                Hết món ({soldOutCount})
              </button>
            </div>
            {shownItems.length === 0 ? (
              <p role="status">Không có món nào ở trạng thái này.</p>
            ) : (
              <div className="account-card account-table-wrap" tabIndex={0} role="region" aria-labelledby="staff-menu-title">
                <table className="account-table" aria-labelledby="staff-menu-title">
                  <thead><tr><th scope="col">Món</th><th scope="col">Hiển thị</th>
                    <th scope="col">Phục vụ</th><th scope="col">Thao tác</th></tr></thead>
                  <tbody>
                    {shownItems.map((item) => {
                      const action = item.availability === 'AVAILABLE' ? 'Đánh dấu hết món' : 'Đánh dấu còn món'
                      return (
                        <tr key={item.id}>
                          <th scope="row">{item.nameVi}</th>
                          <td>{item.visible ? 'Đang hiện' : 'Đang ẩn'}</td>
                          <td><MenuAvailabilityBadge item={item} /></td>
                          <td>
                            <button className="account-button" type="button" disabled={pending !== null}
                              aria-label={`${action} cho ${item.nameVi}`} onClick={() => void changeAvailability(item)}>
                              {pending === item.id ? 'Đang lưu…' : action}
                            </button>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </>
        )
      })()}
    </section>
  )
}
