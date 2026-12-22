import type { Availability, AvailableTable, BookingSlot } from '../../api/bookingApi'
import { bookingDateTime, type BookingChoice } from '../../utils/booking'

function TableOptions({ slot, tables, choose }: {
  slot: BookingSlot
  tables: AvailableTable[]
  choose: (choice: BookingChoice) => void
}) {
  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm list-none pl-0 m-0">
      {tables.map((table) => (
        <li
          key={table.id}
          className="flex items-center justify-between gap-2 p-3 rounded-xl bg-light-surface-container-low border border-[#E2D6C3] hover:border-light-primary transition-colors"
        >
          <div>
            <strong className="font-mono text-title-md text-light-primary block">{table.code}</strong>
            <small className="text-body-sm text-light-on-surface-variant">{table.capacity} khách</small>
          </div>
          <button
            type="button"
            className="min-h-[44px] px-3.5 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer"
            aria-label={`Chọn bàn ${table.code}`}
            onClick={() => choose({ table, startTime: slot.startTime, endTime: slot.endTime })}
          >
            Chọn bàn
          </button>
        </li>
      ))}
    </ul>
  )
}

export function BookingTablesStep({ result, choose, back }: {
  result: Availability
  choose: (choice: BookingChoice) => void
  back: () => void
}) {
  const groups = new Map<number, AvailableTable[]>()
  for (const table of result.tables) {
    const group = groups.get(table.areaId)
    if (group) group.push(table)
    else groups.set(table.areaId, [table])
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      <p className="font-mono text-body-md text-light-on-surface-variant m-0">
        {bookingDateTime(result.startTime)} · {result.partySize} khách
      </p>

      {result.tables.length > 0 ? (
        [...groups.entries()].map(([area, tables]) => (
          <section key={area} className="flex flex-col gap-gutter-sm" aria-labelledby={`booking-area-${area}`}>
            <h3 id={`booking-area-${area}`} className="font-title text-title-md text-light-on-surface m-0">
              {tables[0].areaName}
            </h3>
            <TableOptions slot={result} tables={tables} choose={choose} />
          </section>
        ))
      ) : (
        <div className="flex flex-col gap-gutter-md">
          <div className="rounded-xl p-gutter-md bg-warning-container/40 border border-warning text-light-on-surface" role="status">
            {result.guidance ?? 'Hết bàn theo yêu cầu. Bạn có thể chọn một phương án còn chỗ bên dưới.'}
          </div>
          {result.alternatives.length > 0 && (
            <section className="flex flex-col gap-gutter-md bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-gutter-md" aria-labelledby="booking-alternatives">
              <h3 id="booking-alternatives" className="font-title text-title-md text-light-on-surface m-0">
                Phương án thay thế
              </h3>
              {result.alternatives.map((option, index) => (
                <section
                  className="flex flex-col gap-2"
                  key={`${option.areaId}/${option.startTime}`}
                  aria-labelledby={`booking-alternative-${index}`}
                >
                  <h4 id={`booking-alternative-${index}`} className="font-label text-label-md text-light-primary m-0">
                    {option.areaName} · {bookingDateTime(option.startTime)}
                  </h4>
                  <TableOptions slot={option} tables={option.tables} choose={choose} />
                </section>
              ))}
            </section>
          )}
        </div>
      )}

      <div className="flex items-center justify-between pt-gutter-sm border-t border-light-outline-variant">
        <button
          type="button"
          className="min-h-[44px] px-gutter-md py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-lg cursor-pointer"
          onClick={back}
        >
          ← Đổi tiêu chí tìm
        </button>
      </div>
    </div>
  )
}
