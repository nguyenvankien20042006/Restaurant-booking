import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import type { Availability, BookingSearch, Reservation } from '../api/bookingApi'
import { BookingMenuStep } from '../components/booking/BookingMenuStep'
import { BookingReviewStep } from '../components/booking/BookingReviewStep'
import { BookingSearchStep } from '../components/booking/BookingSearchStep'
import { BookingTablesStep } from '../components/booking/BookingTablesStep'
import { ReservationStatusBadge } from '../components/booking/ReservationStatusBadge'
import type { User } from '../types/auth'
import {
  bookingDateTime,
  bookingTotal,
  type BookingChoice,
  type BookingDraft,
  type BookingItem,
} from '../utils/booking'
import { clearBookingProgress, readBookingCart, readBookingProgress, saveBookingCart, saveBookingProgress } from '../utils/bookingCart'
import { formatVnd } from '../utils/format'

const steps = ['Giờ hẹn & khách', 'Chọn bàn', 'Đặt trước món', 'Xác nhận']
type Step = 0 | 1 | 2 | 3

export default function BookingPage({ user, sessionNotice }: { user: User | null; sessionNotice?: ReactNode }) {
  const location = useLocation()
  const navigate = useNavigate()
  const heading = useRef<HTMLHeadingElement>(null)
  const draftFromLogin = location.state?.bookingDraft as BookingDraft | undefined
  const navPrefill = location.state?.bookingPrefill as Partial<BookingSearch> | undefined
  const emptyChatCart = location.state?.emptyChatCart === true
  const hasFullPrefill = Boolean(navPrefill && (navPrefill.date || navPrefill.time || navPrefill.partySize))
  const hasAreaOnlyPrefill = Boolean(!hasFullPrefill && navPrefill?.areaId)
  const initial = draftFromLogin?.search && draftFromLogin.choice?.table && Array.isArray(draftFromLogin.items)
    ? draftFromLogin : undefined
  const [init] = useState(() => {
    const saved = readBookingProgress()
    if (initial) {
      return {
        step: 3 as Step,
        search: initial.search,
        prefill: null as Partial<BookingSearch> | null,
        result: null as Availability | null,
        choice: initial.choice,
        items: initial.items,
      }
    }
    if (hasFullPrefill) {
      return {
        step: 0 as Step,
        search: null as BookingSearch | null,
        prefill: { ...navPrefill },
        result: null as Availability | null,
        choice: null as BookingChoice | null,
        items: emptyChatCart ? [] : readBookingCart(),
      }
    }
    if (hasAreaOnlyPrefill) {
      const base = saved?.search ?? saved?.prefill ?? {}
      return {
        step: 0 as Step,
        search: null as BookingSearch | null,
        prefill: { ...base, areaId: navPrefill?.areaId },
        result: null as Availability | null,
        choice: null as BookingChoice | null,
        items: readBookingCart(),
      }
    }
    return {
      step: (saved?.step ?? 0) as Step,
      search: saved?.search ?? null,
      prefill: saved?.prefill ?? null,
      result: saved?.result ?? null,
      choice: saved?.choice ?? null,
      items: emptyChatCart ? [] : readBookingCart(),
    }
  })
  const [step, setStep] = useState<Step>(init.step)
  const [search, setSearch] = useState<BookingSearch | null>(init.search)
  const [prefill, setPrefill] = useState<Partial<BookingSearch> | null>(init.prefill)
  const [result, setResult] = useState<Availability | null>(init.result)
  const [choice, setChoice] = useState<BookingChoice | null>(init.choice)
  const [items, setItems] = useState<BookingItem[]>(init.items)
  const [confirmed, setConfirmed] = useState<Reservation | null>(null)

  function changeItems(selected: BookingItem[]) {
    setItems(selected)
    saveBookingCart(selected)
  }

  useEffect(() => {
    if (confirmed) return
    saveBookingProgress({ step, search, prefill, result, choice })
  }, [step, search, prefill, result, choice, confirmed])

  useEffect(() => {
    heading.current?.focus()
  }, [step, confirmed])

  useEffect(() => {
    if (initial) {
      saveBookingCart(initial.items)
      void navigate('/booking', { replace: true, state: null })
    } else if (navPrefill || emptyChatCart) {
      if (emptyChatCart) saveBookingCart([])
      void navigate('/booking', { replace: true, state: null })
    }
  }, [initial, navPrefill, emptyChatCart, navigate])

  const subtotal = bookingTotal(items)
  const summaryDate = search?.date ?? prefill?.date
  const summaryTime = search?.time ?? prefill?.time
  const summaryPartySize = search?.partySize ?? prefill?.partySize
  const formattedSummaryDate = summaryDate && /^\d{4}-\d{2}-\d{2}$/.test(summaryDate)
    ? `${summaryDate.slice(8, 10)}/${summaryDate.slice(5, 7)}/${summaryDate.slice(0, 4)}`
    : summaryDate

  if (confirmed) {
    return (
      <section
        className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg max-w-3xl mx-auto w-full"
        aria-labelledby="booking-success"
      >
        <div className="bg-success-container/60 border-2 border-success rounded-2xl p-gutter-lg flex flex-wrap items-center justify-between gap-gutter-md">
          <div>
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <h1 ref={heading} id="booking-success" tabIndex={-1} className="font-mono text-headline-md text-light-primary font-bold m-0">
                Mã đơn: {confirmed.code}
              </h1>
              <ReservationStatusBadge status={confirmed.status} />
            </div>
            <p className="text-body-md text-light-on-surface mt-1.5 m-0">
              Yêu cầu đặt bàn lúc <strong className="font-mono">{bookingDateTime(confirmed.startTime)}</strong> tại{' '}
              <strong>{confirmed.areaName} · {confirmed.tableCode}</strong> đã được ghi nhận.
            </p>
            {confirmed.createdAt && (
              <p className="text-body-sm text-light-on-surface-variant mt-1 m-0">
                Thời gian tạo đơn: <span className="font-mono tabular-nums">{bookingDateTime(confirmed.createdAt)}</span>
              </p>
            )}
          </div>
          <div className="font-mono text-title-lg text-light-primary tabular-nums font-semibold">
            {formatVnd(confirmed.estimatedTotalExact ?? confirmed.estimatedTotal)}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Link
            className="min-h-[44px] inline-flex items-center px-gutter-lg py-2.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-lg hover:opacity-95 no-underline"
            to={`/reservations/${confirmed.code}`}
          >
            Xem chi tiết đơn →
          </Link>
          <Link
            className="min-h-[44px] inline-flex items-center px-gutter-md py-2.5 rounded-xl border border-light-outline-variant bg-white text-light-on-surface font-label text-label-lg hover:bg-light-surface-container-low no-underline"
            to="/reservations"
          >
            Đơn của tôi
          </Link>
          <button
            className="min-h-[44px] px-gutter-md py-2.5 rounded-xl border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-md cursor-pointer"
            type="button"
            onClick={() => {
              setConfirmed(null)
              setSearch(null)
              setPrefill(null)
              setResult(null)
              setChoice(null)
              changeItems([])
              clearBookingProgress()
              setStep(0)
            }}
          >
            Đặt bàn mới
          </button>
        </div>
      </section>
    )
  }

  return (
    <section className="flex flex-col gap-gutter-md" aria-labelledby="booking-title">
      {/* Atmospheric Sub-hero Banner */}
      <div className="relative rounded-2xl overflow-hidden shadow-md border border-white/20 bg-[#1B2E22]">
        <img
          src="/images/hero_nha_hang_moc.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-40"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#13261B]/90 via-[#1D2D21]/85 to-[#2F4F3B]/80" />
        <div className="relative z-10 p-5 md:p-6 flex flex-wrap items-center justify-between gap-gutter-md text-white">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/30 text-amber-200 font-label text-label-sm mb-2">
              <span className="material-symbols-outlined text-body-sm" aria-hidden="true">
                table_restaurant
              </span>
              Đặt chỗ &amp; Chọn món trước
            </span>
            <h1 id="booking-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-white m-0">
              Đặt bàn &amp; Đặt trước món
            </h1>
            <p className="font-body text-body-md text-emerald-100/90 m-0 mt-1">
              Giờ mở cửa 10:00–22:00, mỗi lượt 120 phút.
            </p>
          </div>
          <Link
            to="/menu"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-white/25 bg-white/15 backdrop-blur-md text-white font-label text-label-md hover:bg-white/25 transition-colors no-underline"
          >
            <span className="material-symbols-outlined text-title-md text-amber-300" aria-hidden="true">
              restaurant_menu
            </span>
            <span>Xem thêm thực đơn</span>
          </Link>
        </div>
      </div>

      {/* Stitch Stepper Pills */}
      <ol
        className="flex flex-wrap items-center gap-gutter-xs bg-white/90 backdrop-blur-sm border border-[#E2D6C3] rounded-2xl p-1.5 shadow-sm self-start list-none m-0"
        aria-label="Tiến trình đặt bàn"
      >
        {steps.map((name, index) => {
          const active = index === step
          const done = index < step
          return (
            <li
              key={name}
              aria-current={active ? 'step' : undefined}
              className={`px-3.5 py-2 rounded-xl font-label text-label-md transition-colors ${
                active
                  ? 'bg-light-primary text-light-on-primary shadow-sm'
                  : done
                    ? 'bg-light-primary-container/60 text-light-on-primary-container'
                    : 'text-light-on-surface-variant'
              }`}
            >
              {index + 1}. {name}
            </li>
          )
        })}
      </ol>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          <section
            className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-lg md:p-gutter-xl flex flex-col gap-gutter-lg"
            aria-labelledby="booking-step"
          >
            <h2 ref={heading} tabIndex={-1} id="booking-step" className="font-title text-title-lg text-light-on-surface m-0">
              Bước {step + 1}: {steps[step]}
            </h2>

            {step === 0 && (
              <BookingSearchStep
                previous={search ?? prefill}
                found={(query, response) => {
                  setSearch(query)
                  setPrefill(null)
                  setResult(response)
                  setChoice(null)
                  setStep(1)
                }}
              />
            )}

            {step === 1 && result && (
              <BookingTablesStep
                result={result}
                back={() => setStep(0)}
                choose={(next) => {
                  setChoice(next)
                  setStep(2)
                }}
              />
            )}

            {step === 2 && (
              <BookingMenuStep
                items={items}
                onChange={changeItems}
                back={() => setStep(result ? 1 : 0)}
                next={() => setStep(3)}
              />
            )}

            {step === 3 && search && choice && (
              <BookingReviewStep
                draft={{ search, choice, items }}
                user={user}
                sessionNotice={sessionNotice}
                changeItems={changeItems}
                back={() => setStep(2)}
                searchAgain={() => setStep(0)}
                complete={(order) => {
                  changeItems([])
                  clearBookingProgress()
                  setConfirmed(order)
                }}
              />
            )}
          </section>
        </div>

        {/* Right Sidebar: Live Booking Summary */}
        <aside className="lg:col-span-4 lg:sticky lg:top-24 bg-light-surface-container-lowest border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between border-b border-light-outline-variant pb-3">
            <h2 className="font-title text-title-lg text-light-on-surface m-0">Tóm tắt đặt bàn</h2>
            <span className="px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm">
              Bước {step + 1}/4
            </span>
          </div>

          <div className="flex flex-col gap-2.5 text-body-md">
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Ngày &amp; giờ</span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {choice
                  ? bookingDateTime(choice.startTime)
                  : formattedSummaryDate && summaryTime
                    ? `${formattedSummaryDate} · ${summaryTime}`
                    : formattedSummaryDate || summaryTime || 'Chưa chọn'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Số khách</span>
              <span className="font-mono text-mono-md text-light-on-surface tabular-nums">
                {summaryPartySize ? `${summaryPartySize} khách` : '—'}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-light-on-surface-variant">Bàn đã chọn</span>
              <span className="font-label text-label-md text-light-on-surface text-right">
                {choice ? `${choice.table.areaName} · ${choice.table.code}` : 'Chưa chọn bàn'}
              </span>
            </div>
          </div>

          <div className="border-t border-light-outline-variant pt-3 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-label text-label-md text-light-on-surface-variant">Món đặt trước</span>
              <span className="font-mono text-mono-sm text-light-on-surface">
                {items.reduce((sum, item) => sum + item.quantity, 0)} phần
              </span>
            </div>
            {items.length > 0 ? (
              <ul className="flex flex-col gap-1 text-body-sm text-light-on-surface-variant list-none pl-0 m-0">
                {items.map((item) => (
                  <li key={item.menuItemId} className="flex justify-between gap-2">
                    <span className="truncate">
                      {item.quantity} × {item.name}
                    </span>
                    <span className="font-mono tabular-nums shrink-0">
                      {formatVnd(bookingTotal([item]))}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-body-sm text-light-on-surface-variant m-0">Chưa chọn món đặt trước.</p>
            )}
          </div>

          <div className="border-t border-light-outline-variant pt-3 flex items-baseline justify-between">
            <span className="font-title text-title-md text-light-on-surface">Tạm tính món</span>
            <span className="font-mono text-title-lg text-light-primary tabular-nums font-semibold">
              {formatVnd(subtotal)}
            </span>
          </div>
        </aside>
      </div>
    </section>
  )
}
