import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { deleteChatSession, sendChatMessage } from '../../api/chatApi'
import { ApiRequestError } from '../../api/httpClient'
import type { BookingForm, ChatResponse, MenuCard } from '../../types/api'
import type { BookingItem } from '../../utils/booking'
import { readBookingCart, saveBookingCart } from '../../utils/bookingCart'
import { resolveDishImageUrl } from '../../utils/dishImages'
import { formatVnd } from '../../utils/format'
import { AccountFeedback } from '../account/AccountFields'

type Turn = { id: number; message: string; response: ChatResponse }

const emptyForm: BookingForm = { url: '#booking-form', date: null, time: null, partySize: null }
const quickPrompts = [
  'Gợi ý món chay dưới 200k cho 2 người',
  'Món nào không có đậu phộng?',
  'Đặt bàn 4 người tối nay lúc 19:00',
]

function ChatPanel() {
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [bookingForm, setBookingForm] = useState<BookingForm | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [cart, setCart] = useState<BookingItem[]>(() => readBookingCart())
  const nextTurn = useRef(0)
  const transcript = useRef<HTMLDivElement>(null)

  function toggleSuggestedDish(card: MenuCard) {
    const exists = cart.some((item) => item.menuItemId === card.menuItemId)
    const next = exists
      ? cart.filter((item) => item.menuItemId !== card.menuItemId)
      : [...cart, {
          menuItemId: card.menuItemId,
          name: card.name,
          quantity: Math.max(1, card.quantity || 1),
          expectedUnitPrice: String(card.unitPrice),
        }].slice(0, 30)
    setCart(next)
    saveBookingCart(next)
  }

  useEffect(() => {
    const log = transcript.current
    if (log) log.scrollTop = log.scrollHeight
  }, [turns])

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const message = input.trim()
    if (busy || !message) return
    setBusy(true)
    setError('')
    try {
      const result = await sendChatMessage(message, sessionId)
      setSessionId(result.sessionId)
      const id = nextTurn.current++
      setTurns((previous) => [...previous, { id, message, response: result }])
      if (result.bookingForm) setBookingForm(result.bookingForm)
      setInput('')
    } catch (caught) {
      if (caught instanceof ApiRequestError) {
        if (caught.status === 429) {
          setError(
            caught.retryAfter
              ? `Bạn đã gửi quá nhiều tin. Hãy thử lại sau ${caught.retryAfter} giây.`
              : 'Bạn đã gửi quá nhiều tin. Hãy thử lại sau.',
          )
          return
        }
        if (caught.status === 404 && sessionId) {
          setSessionId(null)
          setError('Phiên trò chuyện đã hết hạn. Hãy gửi lại tin nhắn để bắt đầu phiên mới.')
          return
        }
      }
      setError('Trợ lý đang gián đoạn. Bạn có thể chuẩn bị thông tin đặt bàn bên dưới.')
      setBookingForm((previous) => previous ?? emptyForm)
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      if (sessionId) {
        try {
          await deleteChatSession(sessionId)
        } catch (caught) {
          if (!(caught instanceof ApiRequestError && caught.status === 404)) {
            throw caught
          }
        }
      }
      setSessionId(null)
      setTurns([])
      setInput('')
      setBookingForm(null)
    } catch {
      setError('Chưa xóa được phiên trên máy chủ. Hãy thử lại.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <section
      className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-md overflow-hidden flex flex-col"
      aria-labelledby="chat-title"
    >
      <header className="px-4 md:px-gutter-lg py-gutter-md border-b border-emerald-900/10 bg-gradient-to-r from-[#213B2B] to-[#2F4F3B] text-white flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="material-symbols-outlined text-amber-300" aria-hidden="true">smart_toy</span>
          <h2 id="chat-title" tabIndex={-1} className="font-title text-title-md text-white m-0 focus:outline-none">
            Trợ lý Mộc (Việt – Anh)
          </h2>
        </div>
        <span className="text-body-sm text-emerald-100/90">Chỉ tạo đơn khi bạn bấm Xác nhận</span>
      </header>

      <div className="p-4 md:p-gutter-lg flex flex-col gap-gutter-md">
        {turns.length === 0 && (
          <div className="flex flex-col gap-3">
            <p className="text-body-md text-light-on-surface-variant m-0">
              Hỏi bằng tiếng Việt hoặc tiếng Anh để được gợi ý món theo khẩu vị, ngân sách hoặc tạo nhanh yêu cầu đặt bàn.
            </p>
            <div className="flex flex-wrap gap-2" aria-label="Gợi ý câu hỏi nhanh">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  className="px-3 py-1.5 rounded-full border border-[#E2D6C3] bg-light-surface-container-low hover:border-light-primary font-label text-label-sm text-light-on-surface cursor-pointer disabled:opacity-50"
                  disabled={busy}
                  onClick={() => setInput(prompt)}
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          ref={transcript}
          className="flex flex-col gap-gutter-md max-h-[28rem] overflow-y-auto"
          role="log"
          aria-label="Hội thoại"
          tabIndex={turns.length ? 0 : undefined}
        >
          {turns.map(({ id, message, response }) => (
            <div key={id} className="flex flex-col gap-3">
              <p className="self-end max-w-[88%] rounded-2xl rounded-tr-sm bg-gradient-to-r from-[#2A4A37] to-[#3B624B] text-white p-3.5 text-body-md shadow-sm m-0">
                {message}
              </p>
              <div
                className="self-start max-w-[94%] rounded-2xl rounded-tl-sm bg-light-surface-container-low border border-[#E2D6C3] p-gutter-md flex flex-col gap-3"
                lang={response.language}
              >
                <p className="text-body-md text-light-on-surface m-0">{response.reply}</p>
                <MenuCards
                  cards={response.cards}
                  language={response.language}
                  cart={cart}
                  onToggle={toggleSuggestedDish}
                />
                {response.bookingForm && (
                  <a
                    className="self-start inline-flex items-center gap-1 text-light-primary font-label text-label-md underline"
                    href={response.bookingForm.url}
                  >
                    {response.language === 'en' ? 'Open booking form →' : 'Mở biểu mẫu đặt bàn →'}
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>

        <form onSubmit={(event) => void send(event)} className="flex flex-col gap-2 pt-2 border-t border-light-outline-variant">
          <label htmlFor="chat-message" className="font-label text-label-sm text-light-on-surface-variant">
            Tin nhắn
          </label>
          <textarea
            id="chat-message"
            value={input}
            maxLength={500}
            rows={2}
            disabled={busy}
            placeholder="Hỏi bằng tiếng Việt hoặc English..."
            onChange={(event) => setInput(event.target.value)}
            className="w-full rounded-xl border border-light-outline-variant bg-white px-3 py-2 text-body-md text-light-on-surface"
          />
          <div className="flex flex-wrap items-center gap-2">
            <button
              className="min-h-[44px] px-5 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md shadow-sm hover:opacity-95 cursor-pointer disabled:opacity-50"
              type="submit"
              disabled={busy || !input.trim()}
            >
              Gửi
            </button>
            <button
              className="min-h-[44px] px-4 py-2 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer disabled:opacity-50"
              type="button"
              disabled={busy || (!turns.length && !bookingForm)}
              onClick={() => void reset()}
            >
              Chat mới
            </button>
          </div>
        </form>

        {busy && <p className="text-body-sm text-light-on-surface-variant m-0" role="status">Đang xử lý…</p>}
        <AccountFeedback error={error} />

        {bookingForm && (
          <BookingDetails
            key={`${bookingForm.date}/${bookingForm.time}/${bookingForm.partySize}`}
            details={bookingForm}
          />
        )}
      </div>
    </section>
  )
}

function MenuCards({ cards, language, cart, onToggle }: {
  cards: MenuCard[]
  language: 'vi' | 'en'
  cart: BookingItem[]
  onToggle: (card: MenuCard) => void
}) {
  if (!cards.length) return null
  const english = language === 'en'
  const selectedIds = new Set(cart.map((item) => item.menuItemId))
  return (
    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 list-none pl-0 m-0">
      {cards.map((card) => {
        const selected = selectedIds.has(card.menuItemId)
        const imgUrl = resolveDishImageUrl(card.name, undefined)
        return (
          <li
            key={card.menuItemId}
            className="bg-white border border-[#E2D6C3] rounded-xl p-2.5 flex flex-col gap-2 shadow-sm"
          >
            <div className="flex items-center gap-2.5">
              {imgUrl && (
                <img
                  src={imgUrl}
                  alt={card.name}
                  className="w-12 h-12 rounded-lg object-cover shrink-0 border border-light-outline-variant"
                />
              )}
              <div className="flex-1 min-w-0">
                <strong className="font-title text-title-sm text-light-on-surface block truncate">{card.name}</strong>
                <span className="font-mono text-mono-sm text-light-primary tabular-nums">
                  {formatVnd(card.total, language)}
                </span>
              </div>
            </div>
            <span className="text-body-sm text-light-on-surface-variant">
              {card.quantity} × {formatVnd(card.unitPrice, language)} · {english ? 'Serves' : 'Khẩu phần'} {card.servingSize}{' '}
              {english ? 'per serving' : 'người'}
            </span>
            <button
              type="button"
              className={`min-h-[38px] px-3 py-1.5 rounded-lg font-label text-label-sm cursor-pointer ${
                selected
                  ? 'bg-success-container text-on-success-container border border-success'
                  : 'bg-light-primary text-light-on-primary hover:opacity-95'
              }`}
              aria-pressed={selected}
              onClick={() => onToggle(card)}
            >
              {selected ? (english ? 'Selected' : 'Đã trong giỏ') : (english ? '+ Pre-order' : '+ Chọn trước món')}
            </button>
          </li>
        )
      })}
    </ul>
  )
}

function BookingDetails({ details }: { details: BookingForm }) {
  const navigate = useNavigate()

  function openBooking(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const partySize = Number(fields.get('partySize'))
    void navigate('/booking', {
      state: {
        bookingPrefill: {
          date: fields.get('date') || undefined,
          time: fields.get('time') || undefined,
          partySize: partySize || undefined,
        },
      },
    })
  }

  return (
    <form
      id="booking-form"
      className="bg-light-surface-container-low border border-[#E2D6C3] rounded-xl p-gutter-md flex flex-col gap-3 focus:outline-none"
      tabIndex={-1}
      aria-labelledby="booking-form-title"
      onSubmit={openBooking}
    >
      <div>
        <h3 id="booking-form-title" className="font-title text-title-md text-light-on-surface m-0">
          Chuẩn bị thông tin đặt bàn
        </h3>
        <p className="text-body-sm text-light-on-surface-variant m-0 mt-0.5">
          Thông tin tại đây chưa được gửi đến nhà hàng.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm">Ngày</span>
          <input
            name="date"
            type="date"
            defaultValue={details.date ?? ''}
            className="min-h-[42px] rounded-xl border border-light-outline-variant bg-white px-3 py-1.5 text-body-sm"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm">Giờ</span>
          <input
            name="time"
            type="time"
            defaultValue={details.time?.slice(0, 5) ?? ''}
            className="min-h-[42px] rounded-xl border border-light-outline-variant bg-white px-3 py-1.5 text-body-sm"
          />
        </label>
        <label className="flex flex-col gap-1">
          <span className="font-label text-label-sm">Số khách</span>
          <input
            name="partySize"
            type="number"
            min={1}
            max={20}
            defaultValue={details.partySize ?? ''}
            className="min-h-[42px] rounded-xl border border-light-outline-variant bg-white px-3 py-1.5 text-body-sm"
          />
        </label>
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer"
        >
          Tiếp tục đặt bàn →
        </button>
      </div>
    </form>
  )
}

export default ChatPanel
