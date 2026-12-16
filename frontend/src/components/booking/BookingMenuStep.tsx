import { useState } from 'react'
import { validateBookingMenuItems } from '../../utils/booking'
import type { BookingItem } from '../../utils/booking'
import { AccountFeedback } from '../account/AccountFields'
import { BookingMenuEditor } from './BookingMenuEditor'

export function BookingMenuStep({ items, onChange, next, back }: {
  items: BookingItem[]
  onChange: (items: BookingItem[]) => void
  next: () => void
  back: () => void
}) {
  const [error, setError] = useState('')

  return (
    <form className="account-form" aria-label="Chọn món đặt trước" onSubmit={(event) => {
      event.preventDefault()
      const issue = validateBookingMenuItems(items)
      setError(issue)
      if (!issue) next()
    }}>
      <BookingMenuEditor items={items} onChange={(selected) => { setError(''); onChange(selected) }} />
      <AccountFeedback error={error} />
      <div className="account-actions">
        <button className="account-button" type="button" onClick={back}>Quay lại</button>
        <button className="account-button" type="button" onClick={() => { onChange([]); next() }}>Bỏ qua</button>
        {items.length > 0 && <button className="account-button account-button--primary" type="submit">Tiếp tục</button>}
      </div>
    </form>
  )
}
