import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router'
import { deleteChatSession, sendChatMessage } from '../../api/chatApi'
import { ApiRequestError } from '../../api/httpClient'
import type { BookingForm, ChatResponse, MenuCard } from '../../types/api'
import type { BookingItem } from '../../utils/booking'
import { readBookingCart, saveBookingCart } from '../../utils/bookingCart'
import { formatVnd } from '../../utils/format'
import { AccountFeedback } from '../account/AccountFields'
import './ChatPanel.css'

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
    <section className="restaurant-chat" aria-labelledby="chat-title">
      <h2 id="chat-title" tabIndex={-1}>Trợ lý nhà hàng</h2>
      {turns.length === 0 && (
        <>
          <p>Hỏi bằng tiếng Việt hoặc tiếng Anh để được gợi ý món theo khẩu vị, ngân sách hoặc tạo nhanh yêu cầu đặt bàn.</p>
          <div className="chat-quick-prompts" aria-label="Gợi ý câu hỏi nhanh">
            {quickPrompts.map((prompt) => (
              <button key={prompt} type="button" className="chat-prompt-chip" disabled={busy}
                onClick={() => setInput(prompt)}>
                {prompt}
              </button>
            ))}
          </div>
        </>
      )}
      <div ref={transcript} className="chat-transcript" role="log" aria-label="Hội thoại"
        tabIndex={turns.length ? 0 : undefined}>
        {turns.map(({ id, message, response }) => (
          <div key={id} className="chat-turn">
            <p className="chat-user-message">{message}</p>
            <div className="chat-assistant-reply" lang={response.language}>
              <p>{response.reply}</p>
              <MenuCards cards={response.cards} language={response.language} cart={cart} onToggle={toggleSuggestedDish} />
              {response.bookingForm && (
                <a className="chat-form-jump" href={response.bookingForm.url}>
                  {response.language === 'en' ? 'Open booking form' : 'Mở biểu mẫu đặt bàn'}
                </a>
              )}
            </div>
          </div>
        ))}
      </div>
      <form onSubmit={(event) => void send(event)}>
        <label htmlFor="chat-message">Tin nhắn</label>
        <textarea id="chat-message" value={input} maxLength={500} rows={2}
          disabled={busy} onChange={(event) => setInput(event.target.value)} />
        <div className="chat-actions">
          <button className="account-button account-button--primary" type="submit" disabled={busy || !input.trim()}>Gửi</button>
          <button className="account-button" type="button" disabled={busy || (!turns.length && !bookingForm)} onClick={() => void reset()}>
            Chat mới
          </button>
        </div>
      </form>
      {busy && <p className="chat-progress" role="status">Đang xử lý…</p>}
      <AccountFeedback error={error} />
      {bookingForm && (
        <BookingDetails
          key={`${bookingForm.date}/${bookingForm.time}/${bookingForm.partySize}`}
          details={bookingForm}
        />
      )}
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
    <ul className="chat-menu-cards">
      {cards.map((card) => {
        const selected = selectedIds.has(card.menuItemId)
        return (
          <li key={card.menuItemId}>
            <div className="chat-menu-card-head">
              <strong>{card.name}</strong>
              <span className="chat-menu-card-price">{formatVnd(card.total, language)}</span>
            </div>
            <span className="chat-menu-card-meta">
              {card.quantity} × {formatVnd(card.unitPrice, language)} · {english ? 'Serves' : 'Khẩu phần'} {card.servingSize} {english ? 'per serving' : 'người'}
            </span>
            <button type="button"
              className={`account-button chat-card-toggle${selected ? ' chat-card-toggle--selected' : ''}`}
              aria-pressed={selected}
              onClick={() => onToggle(card)}>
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
    <form id="booking-form" className="chat-booking-form account-form" tabIndex={-1}
      aria-labelledby="booking-form-title" onSubmit={openBooking}>
      <h3 id="booking-form-title">Chuẩn bị thông tin đặt bàn</h3>
      <p>Thông tin tại đây chưa được gửi đến nhà hàng.</p>
      <div className="chat-booking-fields">
        <label>Ngày <input name="date" type="date" defaultValue={details.date ?? ''} /></label>
        <label>Giờ <input name="time" type="time" defaultValue={details.time?.slice(0, 5) ?? ''} /></label>
        <label>Số khách <input name="partySize" type="number" min={1} max={20} defaultValue={details.partySize ?? ''} /></label>
      </div>
      <div className="account-actions">
        <button type="submit" className="account-button account-button--primary">Tiếp tục đặt bàn</button>
      </div>
    </form>
  )
}

export default ChatPanel
