import { useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { deleteChatSession, sendChatMessage } from '../../api/chatApi'
import { ApiRequestError } from '../../api/httpClient'
import type { BookingForm, ChatResponse, MenuCard } from '../../types/api'
import { formatVnd } from '../../utils/format'
import './ChatPanel.css'

type Turn = { id: number; message: string; response: ChatResponse }

const emptyForm: BookingForm = { url: '#booking-form', date: null, time: null, partySize: null }

function ChatPanel() {
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [bookingForm, setBookingForm] = useState<BookingForm | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const nextTurn = useRef(0)
  const transcript = useRef<HTMLDivElement>(null)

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
      <h2 id="chat-title">Trợ lý nhà hàng</h2>
      {turns.length === 0 && <p>Thử hỏi “Gợi ý món chay dưới 200k cho 2 người”.</p>}
      <div ref={transcript} className="chat-transcript" role="log" aria-label="Hội thoại">
        {turns.map(({ id, message, response }) => (
          <div key={id} className="chat-turn">
            <p className="chat-user-message">{message}</p>
            <div lang={response.language}>
              <p>{response.reply}</p>
              <MenuCards cards={response.cards} language={response.language} />
              {response.bookingForm && (
                <a href={response.bookingForm.url}>{response.language === 'en' ? 'Open booking form' : 'Mở biểu mẫu đặt bàn'}</a>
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
          <button type="submit" disabled={busy || !input.trim()}>Gửi</button>
          <button type="button" disabled={busy || (!turns.length && !bookingForm)} onClick={() => void reset()}>
            Chat mới
          </button>
        </div>
      </form>
      {busy && <p role="status">Đang xử lý…</p>}
      {error && <p role="alert">{error}</p>}
      {bookingForm && (
        <BookingDetails
          key={`${bookingForm.date}/${bookingForm.time}/${bookingForm.partySize}`}
          details={bookingForm}
        />
      )}
    </section>
  )
}

function MenuCards({ cards, language }: { cards: MenuCard[]; language: 'vi' | 'en' }) {
  if (!cards.length) return null
  const english = language === 'en'
  return (
    <ul className="chat-menu-cards">
      {cards.map((card) => (
        <li key={card.menuItemId}>
          <strong>{card.name}</strong>
          <span>{card.quantity} × {formatVnd(card.unitPrice, language)} = {formatVnd(card.total, language)}</span>
          <span>{english ? 'Serves' : 'Khẩu phần'} {card.servingSize} {english ? 'per serving' : 'người mỗi suất'}</span>
        </li>
      ))}
    </ul>
  )
}

function BookingDetails({ details }: { details: BookingForm }) {
  return (
    <section id="booking-form" className="chat-booking-form" tabIndex={-1} aria-labelledby="booking-form-title">
      <h3 id="booking-form-title">Chuẩn bị thông tin đặt bàn</h3>
      <p>Thông tin tại đây chưa được gửi đến nhà hàng.</p>
      <div className="chat-booking-fields">
        <label>Ngày <input type="date" defaultValue={details.date ?? ''} /></label>
        <label>Giờ <input type="time" defaultValue={details.time?.slice(0, 5) ?? ''} /></label>
        <label>Số khách <input type="number" min={1} max={20} defaultValue={details.partySize ?? ''} /></label>
      </div>
    </section>
  )
}

export default ChatPanel
