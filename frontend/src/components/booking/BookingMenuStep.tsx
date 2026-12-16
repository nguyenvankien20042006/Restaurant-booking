import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { listMenuItems } from '../../api/menuApi'
import type { MenuItem } from '../../types/api'
import { bookingTotal, validateBookingMenuItems } from '../../utils/booking'
import type { BookingItem } from '../../utils/booking'
import { formatVnd } from '../../utils/format'
import { canSelectMenuItem, menuError } from '../../utils/menu'
import { AccountFeedback, AccountField } from '../account/AccountFields'

export function BookingMenuStep({ previous, next, back }: {
  previous: BookingItem[]
  next: (items: BookingItem[]) => void
  back: () => void
}) {
  const [quantities, setQuantities] = useState(() =>
    Object.fromEntries(previous.map((item) => [item.menuItemId, String(item.quantity)])))
  const [catalog, setCatalog] = useState<MenuItem[] | null>(null)
  const [error, setError] = useState('')
  const [validation, setValidation] = useState('')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    void listMenuItems({}, controller.signal).then(
      (items) => { if (!controller.signal.aborted) setCatalog(items.filter(canSelectMenuItem)) },
      (cause: unknown) => {
        if (!controller.signal.aborted) setError(menuError(cause, 'Không thể tải danh sách món.'))
      },
    )
    return () => controller.abort()
  }, [attempt])

  const invalidQuantity = (catalog ?? []).some((item) => {
    const raw = (quantities[item.id] ?? '').trim()
    if (!raw) return false
    const quantity = Number(raw)
    return !Number.isInteger(quantity) || quantity < 0 || quantity > 50
  })
  const items = (catalog ?? []).flatMap((item) => {
    const quantity = Number(quantities[item.id] ?? 0)
    return Number.isInteger(quantity) && quantity > 0 && quantity <= 50 ? [{
      menuItemId: item.id, name: item.nameVi, expectedUnitPrice: item.priceExact ?? String(item.price), quantity,
    }] : []
  })
  const previousUnavailable = catalog !== null && previous.some((item) =>
    !catalog.some((current) => current.id === item.menuItemId))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const issue = validateBookingMenuItems(items, invalidQuantity)
    if (issue) {
      setValidation(issue)
      return
    }
    next(items)
  }

  return (
    <form className="account-form" aria-label="Chọn món đặt trước" onSubmit={submit}>
      {!catalog && !error && <p role="status">Đang tải món có thể đặt…</p>}
      {error && (
        <div className="booking-stack">
          <AccountFeedback error={error} />
          <button className="account-button" type="button" onClick={() => {
            setError('')
            setAttempt((value) => value + 1)
          }}>Tải lại món</button>
        </div>
      )}
      {previousUnavailable && <p role="status">Một số món bạn chọn trước đó đã hết hoặc ngừng phục vụ.</p>}
      {catalog && (catalog.length ? (
        <ul className="booking-menu">
          {catalog.map((item) => (
            <li key={item.id}>
              <div>
                <strong>{item.nameVi}</strong>
                <small>{formatVnd(item.priceExact ?? item.price)}</small>
              </div>
              <AccountField label="Số lượng" aria-label={`Số lượng ${item.nameVi}`} type="number"
                min={0} max={50} step={1} value={quantities[item.id] ?? ''}
                onChange={(event) => {
                  const value = event.currentTarget.value
                  setQuantities((previous) => ({ ...previous, [item.id]: value }))
                  setValidation('')
                }} />
            </li>
          ))}
        </ul>
      ) : <p>Hiện chưa có món có thể đặt trước.</p>)}
      <AccountFeedback error={validation} />
      {!invalidQuantity && items.length > 0 && <p className="booking-total">Tạm tính <strong>{formatVnd(bookingTotal(items))}</strong></p>}
      <div className="account-actions">
        <button className="account-button" type="button" onClick={back}>Quay lại</button>
        <button className="account-button" type="button" onClick={() => next([])}>Bỏ qua</button>
        {catalog && (items.length > 0 || invalidQuantity) && (
          <button className="account-button account-button--primary" type="submit">Tiếp tục</button>
        )}
      </div>
    </form>
  )
}
