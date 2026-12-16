import { useEffect, useId, useState } from 'react'
import { listMenuItems } from '../../api/menuApi'
import type { MenuItem } from '../../types/api'
import { bookingTotal } from '../../utils/booking'
import type { BookingItem } from '../../utils/booking'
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

  function add() {
    if (!choice || items.length >= 30) return
    const existing = originalById.get(choice.id)
    onChange([...items, {
      menuItemId: choice.id, name: existing?.name ?? choice.nameVi, quantity: 1,
      expectedUnitPrice: existing?.expectedUnitPrice ?? choice.priceExact ?? String(choice.price),
    }])
    setPicked('')
  }

  function replace(item: BookingItem, patch: Partial<BookingItem>) {
    onChange(items.map((line) => line.menuItemId === item.menuItemId ? { ...line, ...patch } : line))
  }

  return (
    <div className="booking-stack">
      {!catalog && !error && <p role="status">Đang tải thực đơn…</p>}
      {error && (
        <div className="account-actions">
          <AccountFeedback error={error} />
          <button className="account-button" type="button" disabled={disabled} onClick={() => {
            setError('')
            setAttempt((value) => value + 1)
          }}>Tải lại món</button>
        </div>
      )}
      {catalog && choices.length > 0 && (
        <div className="booking-menu-picker">
          <label className="account-field" htmlFor={menuId}>
            <span>Món có thể đặt</span>
            <select id={menuId} value={picked} disabled={disabled || items.length >= 30}
              onChange={(event) => setPicked(event.currentTarget.value)}>
              <option value="">Chọn món</option>
              {choices.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.nameVi} · {formatVnd(originalById.get(item.id)?.expectedUnitPrice ?? item.priceExact ?? item.price)}
                </option>
              ))}
            </select>
          </label>
          <button type="button" className="account-button" disabled={disabled || !choice || items.length >= 30}
            onClick={add}>Thêm món</button>
        </div>
      )}
      {catalog?.length === 0 && <p>Hiện chưa có món có thể thêm.</p>}
      {items.length >= 30 && <p role="status">Đã chọn tối đa 30 món.</p>}

      {items.length > 0 ? (
        <ul className="booking-cart" aria-label="Món đã chọn">
          {items.map((item) => {
            const savedQuantity = originalById.get(item.menuItemId)?.quantity ?? 0
            const limit = available.has(item.menuItemId) ? 50 : savedQuantity
            return (
              <li key={item.menuItemId}>
                <div className="booking-cart-heading">
                  <div>
                    <strong>{item.name}</strong>
                    <small>{formatVnd(item.expectedUnitPrice)} / phần</small>
                  </div>
                  <strong>{formatVnd(bookingTotal([item]))}</strong>
                </div>
                {catalog && !available.has(item.menuItemId) && (
                  <p className="booking-muted">
                    {savedQuantity ? 'Món đã hết hoặc ngừng phục vụ. Bạn có thể giữ, giảm hoặc bỏ món.'
                      : 'Món đã hết hoặc ngừng phục vụ. Hãy xóa món trước khi gửi.'}
                  </p>
                )}
                <div className="booking-quantity">
                  <button type="button" className="account-button" aria-label={`Giảm số lượng ${item.name}`}
                    disabled={disabled || item.quantity <= 1}
                    onClick={() => replace(item, { quantity: item.quantity - 1 })}>−</button>
                  <span aria-live="polite">{item.quantity} phần</span>
                  <button type="button" className="account-button" aria-label={`Tăng số lượng ${item.name}`}
                    disabled={disabled || item.quantity >= limit}
                    onClick={() => replace(item, { quantity: item.quantity + 1 })}>+</button>
                  <button type="button" className="account-button" aria-label={`Xóa ${item.name}`}
                    disabled={disabled} onClick={() => onChange(items.filter((line) => line !== item))}>Xóa</button>
                </div>
                <label className="account-field">
                  <span>Ghi chú món</span>
                  <textarea aria-label={`Ghi chú món ${item.name}`} rows={2} maxLength={255}
                    value={item.note ?? ''} disabled={disabled}
                    onChange={(event) => replace(item, { note: event.currentTarget.value })} />
                </label>
              </li>
            )
          })}
        </ul>
      ) : <p className="booking-muted">Chưa chọn món đặt trước.</p>}
      <p className="booking-total" aria-live="polite">Tạm tính <strong>{formatVnd(bookingTotal(items))}</strong></p>
    </div>
  )
}
