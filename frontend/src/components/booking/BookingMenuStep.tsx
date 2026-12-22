import { useState } from 'react'
import { validateBookingMenuItems, type BookingItem } from '../../utils/booking'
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
    <form
      className="flex flex-col gap-gutter-lg"
      aria-label="Chọn món đặt trước"
      onSubmit={(event) => {
        event.preventDefault()
        const issue = validateBookingMenuItems(items)
        setError(issue)
        if (!issue) next()
      }}
    >
      <BookingMenuEditor items={items} onChange={(selected) => { setError(''); onChange(selected) }} />
      <AccountFeedback error={error} />
      <div className="flex flex-wrap items-center justify-between gap-2 pt-gutter-sm border-t border-light-outline-variant">
        <button
          className="min-h-[44px] px-gutter-md py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-lg cursor-pointer"
          type="button"
          onClick={back}
        >
          ← Quay lại
        </button>
        <div className="flex flex-wrap items-center gap-2">
          <button
            className="min-h-[44px] px-gutter-md py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-lg hover:bg-light-surface-container cursor-pointer"
            type="button"
            onClick={() => { onChange([]); next() }}
          >
            Bỏ qua chọn món
          </button>
          {items.length > 0 && (
            <button
              className="min-h-[44px] px-gutter-lg py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 cursor-pointer"
              type="submit"
            >
              Tiếp tục →
            </button>
          )}
        </div>
      </div>
    </form>
  )
}
