import { useEffect, useState } from 'react'
import { listStaffMenuItems, updateMenuAvailability } from '../api/menuApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { MenuAvailabilityBadge, MenuLoadError } from '../components/menu/MenuFields'
import type { MenuItem } from '../types/api'
import { resolveDishImageUrl } from '../utils/dishImages'
import { formatVnd } from '../utils/format'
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
    <section className="flex flex-col gap-gutter-md" aria-labelledby="staff-menu-title">
      <header className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md">
        <h1 id="staff-menu-title" className="font-headline text-headline-lg-mobile md:text-headline-lg m-0 text-light-on-surface">
          Thực đơn nội bộ · Tình trạng phục vụ
        </h1>
        <p className="text-body-sm text-light-on-surface-variant m-0 mt-1">
          Bật/tắt nhanh trạng thái Còn món hoặc Hết món để đồng bộ thực đơn công khai và luồng đặt bàn.
        </p>
      </header>

      <AccountFeedback error={error} message={message} />
      {loadError && (
        <MenuLoadError
          error={loadError}
          retry={() => {
            setLoadError('')
            setAttempt((value) => value + 1)
          }}
        />
      )}
      {!items && !loadError && <p className="text-body-md text-light-on-surface-variant m-0" role="status">Đang tải món…</p>}
      {items?.length === 0 && <p className="text-body-md text-light-on-surface-variant m-0" role="status">Chưa có món để cập nhật.</p>}

      {!!items?.length && (() => {
        const availableCount = items.filter((item) => item.availability === 'AVAILABLE').length
        const soldOutCount = items.length - availableCount
        const shownItems = availabilityFilter === 'ALL'
          ? items
          : items.filter((item) => item.availability === availabilityFilter)
        return (
          <>
            <div
              className="flex flex-wrap gap-2 bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-3"
              role="group"
              aria-label="Lọc tình trạng phục vụ"
            >
              <button
                type="button"
                className={`min-h-[40px] px-4 py-1.5 rounded-xl font-label text-label-md cursor-pointer ${
                  availabilityFilter === 'ALL'
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
                }`}
                aria-pressed={availabilityFilter === 'ALL'}
                onClick={() => setAvailabilityFilter('ALL')}
              >
                Tất cả ({items.length})
              </button>
              <button
                type="button"
                className={`min-h-[40px] px-4 py-1.5 rounded-xl font-label text-label-md cursor-pointer ${
                  availabilityFilter === 'AVAILABLE'
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
                }`}
                aria-pressed={availabilityFilter === 'AVAILABLE'}
                onClick={() => setAvailabilityFilter('AVAILABLE')}
              >
                Còn món ({availableCount})
              </button>
              <button
                type="button"
                className={`min-h-[40px] px-4 py-1.5 rounded-xl font-label text-label-md cursor-pointer ${
                  availabilityFilter === 'SOLD_OUT'
                    ? 'bg-light-primary text-light-on-primary shadow-sm'
                    : 'bg-light-surface-container-low text-light-on-surface border border-light-outline-variant'
                }`}
                aria-pressed={availabilityFilter === 'SOLD_OUT'}
                onClick={() => setAvailabilityFilter('SOLD_OUT')}
              >
                Hết món ({soldOutCount})
              </button>
            </div>

            {shownItems.length === 0 ? (
              <p className="text-body-md text-light-on-surface-variant m-0" role="status">
                Không có món nào ở trạng thái này.
              </p>
            ) : (
              <div
                className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm overflow-x-auto"
                tabIndex={0}
                role="region"
                aria-labelledby="staff-menu-title"
              >
                <table className="w-full text-left border-collapse" aria-labelledby="staff-menu-title">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Món</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Đơn giá</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Hiển thị</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Phục vụ</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {shownItems.map((item) => {
                      const action = item.availability === 'AVAILABLE' ? 'Đánh dấu hết món' : 'Đánh dấu còn món'
                      const imgUrl = resolveDishImageUrl(item.nameVi, item.imageUrl)
                      return (
                        <tr key={item.id} className="hover:bg-light-surface-container-low transition-colors">
                          <th scope="row" className="px-4 py-3 text-left">
                            <div className="flex items-center gap-3">
                              {imgUrl && (
                                <img
                                  src={imgUrl}
                                  alt={item.nameVi}
                                  className="w-11 h-11 rounded-lg object-cover shrink-0 border border-light-outline-variant"
                                />
                              )}
                              <span className="font-title text-title-sm text-light-on-surface">{item.nameVi}</span>
                            </div>
                          </th>
                          <td className="px-4 py-3 font-mono text-mono-sm tabular-nums whitespace-nowrap">
                            {formatVnd(item.priceExact ?? item.price)}
                          </td>
                          <td className="px-4 py-3 text-body-sm whitespace-nowrap">
                            {item.visible ? 'Đang hiện' : 'Đang ẩn'}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <MenuAvailabilityBadge item={item} />
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <button
                              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-light-outline-variant bg-white hover:border-light-primary font-label text-label-sm cursor-pointer disabled:opacity-50"
                              type="button"
                              disabled={pending !== null}
                              aria-label={`${action} cho ${item.nameVi}`}
                              onClick={() => void changeAvailability(item)}
                            >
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
