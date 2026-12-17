import { useEffect, useState } from 'react'
import { Link } from 'react-router'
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
        <div className="account-actions">
          <Link className="account-button" to="/staff">Danh sách đơn</Link>
          <Link className="account-button" to="/staff/check-in">Check-in</Link>
          <Link className="account-button" to="/staff/floor-map">Sơ đồ bàn</Link>
        </div>
      </header>
      <AccountFeedback error={error} message={message} />
      {loadError && <MenuLoadError error={loadError} retry={() => {
        setLoadError('')
        setAttempt((value) => value + 1)
      }} />}
      {!items && !loadError && <p role="status">Đang tải món…</p>}
      {items?.length === 0 && <p role="status">Chưa có món để cập nhật.</p>}
      {!!items?.length && (
        <div className="account-card account-table-wrap">
          <table className="account-table" aria-labelledby="staff-menu-title">
            <thead><tr><th scope="col">Món</th><th scope="col">Hiển thị</th>
              <th scope="col">Phục vụ</th><th scope="col">Thao tác</th></tr></thead>
            <tbody>
              {items.map((item) => {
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
    </section>
  )
}
