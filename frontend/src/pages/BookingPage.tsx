import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { Availability, BookingSearch, Reservation } from '../api/bookingApi'
import { BookingMenuStep } from '../components/booking/BookingMenuStep'
import { BookingReviewStep } from '../components/booking/BookingReviewStep'
import { BookingSearchStep } from '../components/booking/BookingSearchStep'
import { BookingTablesStep } from '../components/booking/BookingTablesStep'
import type { User } from '../types/auth'
import { bookingDateTime, reservationStatuses } from '../utils/booking'
import type { BookingChoice, BookingDraft, BookingItem } from '../utils/booking'
import { readBookingCart, saveBookingCart } from '../utils/bookingCart'

const steps = ['Thông tin đến', 'Chọn bàn', 'Chọn món', 'Xác nhận']
type Step = 0 | 1 | 2 | 3

export default function BookingPage({ user, sessionNotice }: { user: User | null; sessionNotice?: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const draftFromLogin = location.state?.bookingDraft as BookingDraft | undefined
  const bookingPrefill = location.state?.bookingPrefill as Partial<BookingSearch> | undefined
  const initial = draftFromLogin?.search && draftFromLogin.choice?.table && Array.isArray(draftFromLogin.items)
    ? draftFromLogin : undefined
  const [step, setStep] = useState<Step>(initial ? 3 : 0)
  const [search, setSearch] = useState<BookingSearch | null>(initial?.search ?? null)
  const [result, setResult] = useState<Availability | null>(null)
  const [choice, setChoice] = useState<BookingChoice | null>(initial?.choice ?? null)
  const [items, setItems] = useState<BookingItem[]>(() => initial?.items ?? readBookingCart())
  const [confirmed, setConfirmed] = useState<Reservation | null>(null)

  function changeItems(selected: BookingItem[]) {
    setItems(selected)
    saveBookingCart(selected)
  }

  useEffect(() => {
    heading.current?.focus()
  }, [step, confirmed])

  useEffect(() => {
    if (initial) {
      saveBookingCart(initial.items)
      void navigate('/booking', { replace: true, state: null })
    }
  }, [initial, navigate])

  if (confirmed) {
    return (
      <section className="account-card booking-page booking-confirmed" aria-labelledby="booking-success">
        <h1 ref={heading} id="booking-success" tabIndex={-1}>Đã gửi yêu cầu đặt bàn</h1>
        <dl className="booking-facts">
          <div><dt>Mã đơn</dt><dd className="booking-code">{confirmed.code}</dd></div>
          <div><dt>Trạng thái</dt><dd>{reservationStatuses[confirmed.status]}</dd></div>
          <div><dt>Giờ đến</dt><dd>{bookingDateTime(confirmed.startTime)}</dd></div>
          <div><dt>Bàn</dt><dd>{confirmed.areaName} · {confirmed.tableCode}</dd></div>
        </dl>
        <div className="account-actions">
          <Link className="account-button account-button--primary" to={`/reservations/${confirmed.code}`}>
            Xem chi tiết đơn
          </Link>
          <Link className="account-button" to="/reservations">Đơn của tôi</Link>
          <button className="account-button" type="button" onClick={() => {
            setConfirmed(null)
            setSearch(null)
            setResult(null)
            setChoice(null)
            changeItems([])
            setStep(0)
            if (bookingPrefill) void navigate('/booking', { replace: true, state: null })
          }}>Đặt bàn mới</button>
        </div>
      </section>
    )
  }

  return (
    <section className="booking-page" aria-labelledby="booking-title">
      <h1 id="booking-title">Đặt bàn</h1>
      <ol className="booking-progress" aria-label="Tiến trình đặt bàn">
        {steps.map((name, index) => (
          <li key={name} aria-current={index === step ? 'step' : undefined} data-done={index < step}>
            <span className="booking-step-number">{index + 1}</span><span>{name}</span>
          </li>
        ))}
      </ol>
      <section className="account-card" aria-labelledby="booking-step">
        <h2 ref={heading} tabIndex={-1} id="booking-step">{steps[step]}</h2>
        {step === 0 && <BookingSearchStep previous={search ?? bookingPrefill} found={(query, response) => {
          setSearch(query)
          setResult(response)
          setChoice(null)
          setStep(1)
        }} />}
        {step === 1 && result && <BookingTablesStep result={result} back={() => setStep(0)} choose={(next) => {
          setChoice(next)
          setStep(2)
        }} />}
        {step === 2 && <BookingMenuStep items={items} onChange={changeItems}
          back={() => setStep(result ? 1 : 0)} next={() => setStep(3)} />}
        {step === 3 && search && choice && (
          <BookingReviewStep draft={{ search, choice, items }} user={user} sessionNotice={sessionNotice}
            changeItems={changeItems}
            back={() => setStep(2)} searchAgain={() => setStep(0)} complete={(order) => {
              changeItems([])
              setConfirmed(order)
            }} />
        )}
      </section>
    </section>
  )
}
