import { useState, type FormEvent } from 'react'
import type { ChatOptions, ChatResponse } from '../../types/api'
import { bookingDateTime, bookingTotal, restaurantDate } from '../../utils/booking'
import { canConfirmDraft, changeQuantity, chatCart, chatPrefill } from '../../utils/chat'
import { formatVnd } from '../../utils/format'

type Props = {
  language: 'vi' | 'en'
  response?: ChatResponse
  seconds: number
  busy: boolean
  blocked: boolean
  onSend: (message: string, options?: ChatOptions) => void
  confirm: () => void
  openForm: () => void
}

export function DraftPanel({ language, response, seconds, busy, blocked, onSend, confirm, openForm }: Props) {
  const en = language === 'en'
  const draft = response?.draft
  const cart = draft?.items ?? response?.cart ?? []
  const [dirty, setDirty] = useState(false)
  const prefill = chatPrefill(response)
  const expired = Boolean(draft && !seconds)
  const submitLabel = expired
    ? (en ? 'Restore new draft' : 'Khôi phục nháp mới')
    : draft
      ? (en ? 'Update draft' : 'Cập nhật nháp')
      : (en ? 'Find tables' : 'Tìm bàn trống')
  const countdown = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0)
  const pct = expired ? 0 : Math.min(100, Math.round((seconds / 600) * 100))

  function update(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (blocked) return
    const data = new FormData(event.currentTarget)
    const description = [data.get('date'), data.get('time'), data.get('guests'), en ? 'guests' : 'khách'].join(' ')
    const tableId = Number(data.get('table'))
    onSend(description, tableId ? { tableId } : {})
  }

  return (
    <div className="moc-draft" aria-busy={busy}>
      <div className="moc-draft-head">
        <h2>{en ? 'Booking draft' : 'Nháp đặt bàn'}</h2>
        {draft && (
          <span className={`moc-draft-badge ${expired ? 'moc-draft-badge-expired' : ''}`}>
            {expired
              ? (en ? 'Expired' : 'Hết hạn')
              : `${en ? 'Active' : 'Còn hiệu lực'} · ${countdown}`}
          </span>
        )}
      </div>

      {draft && (
        <div className="moc-ttl-track" aria-hidden="true">
          <div
            className={`moc-ttl-fill ${expired ? 'moc-ttl-fill-expired' : ''}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}

      {draft && (
        <div className={expired ? 'moc-expired' : 'moc-live'} role="status" aria-live="polite">
          <strong>{draft.table.code} · {draft.table.areaName}</strong>
          <span>{bookingDateTime(draft.startTime)} · {draft.partySize} {en ? 'guests' : 'khách'}</span>
          {expired && (
            <span>
              {en
                ? 'Draft expired after 10 minutes. Restore a new draft or use the booking form.'
                : 'Nháp đã hết hạn sau 10 phút. Bấm Khôi phục nháp hoặc chuyển sang biểu mẫu đặt bàn.'}
            </span>
          )}
        </div>
      )}

      <form className="moc-draft-form" onSubmit={update} onChange={() => setDirty(true)}>
        <div className="moc-fields">
          <label>
            {en ? 'Date' : 'Ngày hẹn'}
            <input name="date" type="date" min={restaurantDate()} defaultValue={prefill.date} required />
          </label>
          <label>
            {en ? 'Time' : 'Giờ hẹn'}
            <input name="time" type="time" defaultValue={prefill.time} required />
          </label>
          <label>
            {en ? 'Guests' : 'Số khách'}
            <input
              name="guests"
              type="number"
              min={1}
              max={20}
              defaultValue={prefill.partySize}
              placeholder={en ? 'e.g. 4' : 'VD: 4'}
              required
            />
          </label>
        </div>

        {Boolean(response?.availability?.tables.length) && (
          <label className="moc-tables">
            {en ? 'Table & area' : 'Bàn và khu vực'}
            <select name="table" defaultValue={draft?.table.id ?? ''}>
              {!draft && <option value="">{en ? 'Select a table' : 'Chọn bàn'}</option>}
              {response?.availability?.tables.map((table) => (
                <option key={table.id} value={table.id}>
                  {table.code} · {table.areaName} ({table.capacity})
                </option>
              ))}
            </select>
          </label>
        )}

        <button disabled={blocked} className="moc-outline" type="submit">
          {submitLabel}
        </button>
      </form>

      {dirty && (
        <p className="moc-dirty-hint" role="status">
          {en
            ? `Click “${submitLabel}” to save date, time or table changes before editing dishes or confirming.`
            : `Bấm “${submitLabel}” để lưu thay đổi ngày/giờ hoặc bàn trước khi chỉnh món hay xác nhận.`}
        </p>
      )}

      <div className="moc-cart-head">
        <h3>{en ? 'Pre-ordered dishes' : 'Món đặt trước trong nháp'}</h3>
        <span className="moc-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
          {totalQty} {en ? 'items' : 'món'}
        </span>
      </div>

      {cart.length === 0 ? (
        <p className="moc-cart-empty">
          {en
            ? 'Tap “+ Add to draft” on a suggestion in chat, or continue with table only.'
            : 'Bấm “+ Thêm vào nháp” ở gợi ý trong hội thoại hoặc bỏ qua để chỉ đặt bàn.'}
        </p>
      ) : (
        <div className="moc-cart-list">
          {cart.map((dish) => {
            function change(by: number) {
              onSend(en ? 'Update draft' : 'Cập nhật nháp', { items: changeQuantity(cart, dish, dish.quantity + by) })
            }
            return (
              <div key={dish.menuItemId} className="moc-line">
                <div className="moc-line-info">
                  <strong>{dish.name}</strong>
                  {!dish.allergensDeclared
                    ? <small>{en ? 'Allergens not declared' : 'Chưa khai báo dị ứng'}</small>
                    : dish.allergens?.length ? <small>{dish.allergens.join(', ')}</small> : null}
                  <b>{formatVnd(dish.total, language)}</b>
                </div>
                <div className="moc-qty-controls">
                  <button
                    type="button"
                    disabled={blocked || dirty}
                    aria-label={'− ' + dish.name}
                    onClick={() => change(-1)}
                  >
                    −
                  </button>
                  <span className="moc-qty-val">{dish.quantity}</span>
                  <button
                    type="button"
                    disabled={blocked || dirty || dish.quantity >= 50}
                    aria-label={'+ ' + dish.name}
                    onClick={() => change(1)}
                  >
                    +
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      <div className="moc-total">
        <span>{en ? 'Subtotal' : 'Tạm tính'}</span>
        <b>{formatVnd(draft?.estimatedTotal ?? bookingTotal(chatCart(cart)), language)}</b>
      </div>

      <div className="moc-draft-actions">
        {draft && (
          <button
            type="button"
            className="moc-solid"
            disabled={blocked || expired || dirty || !canConfirmDraft(response)}
            onClick={confirm}
          >
            {en ? 'Confirm & create booking' : 'Xác nhận đặt bàn'}
          </button>
        )}
        <button className="moc-form-alt" type="button" onClick={openForm} disabled={busy}>
          {en ? 'Open booking form →' : 'Mở biểu mẫu đặt bàn →'}
        </button>
      </div>
    </div>
  )
}
