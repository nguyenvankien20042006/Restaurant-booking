import { useEffect, useId, useState } from 'react'
import { listMenuItems } from '../../api/menuApi'
import type { MenuItem } from '../../types/api'
import { bookingTotal, type BookingItem } from '../../utils/booking'
import { resolveDishImageUrl } from '../../utils/dishImages'
import { formatVnd } from '../../utils/format'
import { canSelectMenuItem, menuError } from '../../utils/menu'
import { AccountFeedback } from '../account/AccountFields'

export function BookingMenuEditor({ items, original = [], onChange, disabled = false }: {
  items: BookingItem[]
  original?: BookingItem[]
  onChange: (items: BookingItem[]) => void
  disabled?: boolean
}) {
  const menuId = useId()
  const [catalog, setCatalog] = useState<MenuItem[] | null>(null)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  const [picked, setPicked] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    void listMenuItems({}, controller.signal).then(
      (result) => { if (!controller.signal.aborted) setCatalog(result.filter(canSelectMenuItem)) },
      (cause: unknown) => {
        if (!controller.signal.aborted) setError(menuError(cause, 'Không thể tải danh sách món.'))
      },
    )
    return () => controller.abort()
  }, [attempt])

  const selected = new Set(items.map((item) => item.menuItemId))
  const available = new Set(catalog?.map((item) => item.id))
  const originalById = new Map(original.map((item) => [item.menuItemId, item]))
  const choices = catalog?.filter((item) => !selected.has(item.id)) ?? []
  const choice = choices.find((item) => String(item.id) === picked)

  function addItem(menuItem: MenuItem) {
    if (disabled || items.length >= 30 || selected.has(menuItem.id)) return
    const existing = originalById.get(menuItem.id)
    onChange([...items, {
      menuItemId: menuItem.id,
      name: existing?.name ?? menuItem.nameVi,
      quantity: 1,
      expectedUnitPrice: existing?.expectedUnitPrice ?? menuItem.priceExact ?? String(menuItem.price),
    }])
  }

  function add() {
    if (!choice) return
    addItem(choice)
    setPicked('')
  }

  function replace(item: BookingItem, patch: Partial<BookingItem>) {
    onChange(items.map((line) => line.menuItemId === item.menuItemId ? { ...line, ...patch } : line))
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {!catalog && !error && <p className="text-body-md text-light-on-surface-variant m-0" role="status">Đang tải thực đơn…</p>}

      {error && (
        <div className="flex flex-wrap items-center gap-2">
          <AccountFeedback error={error} />
          <button
            className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
            type="button"
            disabled={disabled}
            onClick={() => {
              setError('')
              setAttempt((value) => value + 1)
            }}
          >
            Tải lại món
          </button>
        </div>
      )}

      {catalog && choices.length > 0 && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            {choices.slice(0, 6).map((menuItem) => {
              const imgUrl = resolveDishImageUrl(menuItem.nameVi, menuItem.imageUrl)
              const price = originalById.get(menuItem.id)?.expectedUnitPrice ?? menuItem.priceExact ?? menuItem.price
              return (
                <div
                  key={menuItem.id}
                  className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl border border-[#E2D6C3] bg-light-surface-container-low"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt={menuItem.nameVi}
                        className="w-14 h-14 rounded-lg object-cover shrink-0 border border-light-outline-variant"
                      />
                    )}
                    <div className="min-w-0">
                      <strong className="font-title text-title-sm text-light-on-surface block truncate">
                        {menuItem.nameVi}
                      </strong>
                      <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                        {formatVnd(price)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={disabled || items.length >= 30}
                    onClick={() => addItem(menuItem)}
                    className="min-h-[40px] px-3 py-1.5 rounded-lg bg-light-primary text-light-on-primary font-label text-label-sm hover:opacity-95 shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    + Thêm
                  </button>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-end gap-2 bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-3">
            <label className="flex-1 min-w-[200px] flex flex-col gap-1" htmlFor={menuId}>
              <span className="font-label text-label-sm text-light-on-surface-variant">Món có thể đặt</span>
              <select
                id={menuId}
                value={picked}
                disabled={disabled || items.length >= 30}
                onChange={(event) => setPicked(event.currentTarget.value)}
                className="w-full min-h-[44px] rounded-xl border border-light-outline-variant bg-white px-3 py-2 text-body-sm text-light-on-surface"
              >
                <option value="">Chọn món</option>
                {choices.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.nameVi} · {formatVnd(originalById.get(item.id)?.expectedUnitPrice ?? item.priceExact ?? item.price)}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer disabled:opacity-50"
              disabled={disabled || !choice || items.length >= 30}
              onClick={add}
            >
              Thêm món
            </button>
          </div>
        </>
      )}

      {catalog?.length === 0 && <p className="text-body-md text-light-on-surface-variant m-0">Hiện chưa có món có thể thêm.</p>}
      {items.length >= 30 && <p className="text-body-sm text-warning font-label m-0" role="status">Đã chọn tối đa 30 món.</p>}

      {items.length > 0 ? (
        <ul className="flex flex-col gap-gutter-sm list-none pl-0 m-0" aria-label="Món đã chọn">
          {items.map((item) => {
            const savedQuantity = originalById.get(item.menuItemId)?.quantity ?? 0
            const limit = available.has(item.menuItemId) ? 50 : savedQuantity
            const imgUrl = resolveDishImageUrl(item.name, undefined)
            return (
              <li
                key={item.menuItemId}
                className="rounded-xl border border-[#E2D6C3] bg-light-surface-container-low p-3 flex flex-col gap-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    {imgUrl && (
                      <img
                        src={imgUrl}
                        alt=""
                        aria-hidden="true"
                        className="w-11 h-11 rounded-lg object-cover shrink-0 border border-light-outline-variant"
                      />
                    )}
                    <div>
                      <strong className="font-title text-title-sm text-light-on-surface block">{item.name}</strong>
                      <small className="font-mono text-mono-sm text-light-on-surface-variant">
                        {formatVnd(item.expectedUnitPrice)} / phần
                      </small>
                    </div>
                  </div>
                  <strong className="font-mono text-mono-md text-light-primary tabular-nums">
                    {formatVnd(bookingTotal([item]))}
                  </strong>
                </div>

                {catalog && !available.has(item.menuItemId) && (
                  <p className="text-body-sm text-warning font-label m-0">
                    {savedQuantity
                      ? 'Món đã hết hoặc ngừng phục vụ. Bạn có thể giữ, giảm hoặc bỏ món.'
                      : 'Món đã hết hoặc ngừng phục vụ. Hãy xóa món trước khi gửi.'}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    className="w-9 h-9 rounded-lg border border-light-outline-variant bg-white font-label text-label-lg cursor-pointer disabled:opacity-40"
                    aria-label={`Giảm số lượng ${item.name}`}
                    disabled={disabled || item.quantity <= 1}
                    onClick={() => replace(item, { quantity: item.quantity - 1 })}
                  >
                    −
                  </button>
                  <span className="font-mono text-mono-md px-2" aria-live="polite">
                    {item.quantity} phần
                  </span>
                  <button
                    type="button"
                    className="w-9 h-9 rounded-lg border border-light-outline-variant bg-white font-label text-label-lg cursor-pointer disabled:opacity-40"
                    aria-label={`Tăng số lượng ${item.name}`}
                    disabled={disabled || item.quantity >= limit}
                    onClick={() => replace(item, { quantity: item.quantity + 1 })}
                  >
                    +
                  </button>
                  <button
                    type="button"
                    className="ml-auto px-3 py-1.5 rounded-lg border border-light-error/50 text-light-error font-label text-label-sm hover:bg-light-error-container/30 cursor-pointer disabled:opacity-50"
                    aria-label={`Xóa ${item.name}`}
                    disabled={disabled}
                    onClick={() => onChange(items.filter((line) => line !== item))}
                  >
                    Xóa
                  </button>
                </div>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">Ghi chú món</span>
                  <textarea
                    aria-label={`Ghi chú món ${item.name}`}
                    rows={2}
                    maxLength={255}
                    value={item.note ?? ''}
                    disabled={disabled}
                    onChange={(event) => replace(item, { note: event.currentTarget.value })}
                    className="w-full rounded-xl border border-light-outline-variant bg-white px-3 py-2 text-body-sm text-light-on-surface"
                  />
                </label>
              </li>
            )
          })}
        </ul>
      ) : (
        <p className="text-body-sm text-light-on-surface-variant m-0">Chưa chọn món đặt trước.</p>
      )}

      <div className="border-t border-light-outline-variant pt-3 flex items-center justify-between" aria-live="polite">
        <span className="font-title text-title-md text-light-on-surface">Tạm tính món</span>
        <strong className="font-mono text-title-lg text-light-primary tabular-nums">{formatVnd(bookingTotal(items))}</strong>
      </div>
    </div>
  )
}
