import type { Availability, AvailableTable, BookingSlot } from '../../api/bookingApi'
import { bookingDateTime } from '../../utils/booking'
import type { BookingChoice } from '../../utils/booking'

function TableOptions({ slot, tables, choose }: {
  slot: BookingSlot
  tables: AvailableTable[]
  choose: (choice: BookingChoice) => void
}) {
  return (
    <ul className="booking-table-options">
      {tables.map((table) => (
        <li key={table.id}>
          <div><strong>{table.code}</strong><small>{table.capacity} khách</small></div>
          <button type="button" className="account-button" aria-label={`Chọn bàn ${table.code}`}
            onClick={() => choose({ table, startTime: slot.startTime, endTime: slot.endTime })}>Chọn bàn</button>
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
    <div className="booking-stack">
      <p className="booking-muted">{bookingDateTime(result.startTime)} · {result.partySize} khách</p>
      {result.tables.length > 0 ? [...groups.entries()].map(([area, tables]) => (
        <section key={area} className="booking-options" aria-labelledby={`booking-area-${area}`}>
          <h3 id={`booking-area-${area}`}>{tables[0].areaName}</h3>
          <TableOptions slot={result} tables={tables} choose={choose} />
        </section>
      )) : (
        <div className="booking-stack">
          <p role="status">{result.guidance ?? 'Hết bàn theo yêu cầu. Bạn có thể chọn một phương án còn chỗ bên dưới.'}</p>
          {result.alternatives.length > 0 && (
            <section className="booking-stack booking-alternatives-box" aria-labelledby="booking-alternatives">
              <h3 id="booking-alternatives">Phương án thay thế</h3>
              {result.alternatives.map((option, index) => (
                <section className="booking-options" key={`${option.areaId}/${option.startTime}`}
                  aria-labelledby={`booking-alternative-${index}`}>
                  <h4 id={`booking-alternative-${index}`}>{option.areaName} · {bookingDateTime(option.startTime)}</h4>
                  <TableOptions slot={option} tables={option.tables} choose={choose} />
                </section>
              ))}
            </section>
          )}
        </div>
      )}
      <div className="account-actions">
        <button type="button" className="account-button" onClick={back}>Đổi tiêu chí tìm</button>
      </div>
    </div>
  )
}
