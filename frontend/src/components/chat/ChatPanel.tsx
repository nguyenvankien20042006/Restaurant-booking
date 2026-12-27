import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { confirmChatDraft, deleteChatSession, sendChatMessage } from '../../api/chatApi'
import { ApiRequestError } from '../../api/httpClient'
import type { ChatOptions, ChatResponse } from '../../types/api'
import { bookingDateTime, bookingError } from '../../utils/booking'
import { saveBookingCart } from '../../utils/bookingCart'
import { canConfirmDraft, changeQuantity, chatCart, chatPrefill, confirmationAttempt, invalidateSelection, remainingSeconds } from '../../utils/chat'
import { formatVnd } from '../../utils/format'
import { DraftPanel } from './DraftPanel'
import './ChatPanel.css'

type Turn = { message: string; response: ChatResponse }

function useIsMobileViewport() {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(max-width: 850px)').matches
      : false,
  )
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const mq = window.matchMedia('(max-width: 850px)')
    const onChange = (event: MediaQueryListEvent) => setIsMobile(event.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return isMobile
}

export default function ChatPanel() {
  const navigate = useNavigate()
  const { state, pathname } = useLocation()
  const resume = state?.resume
  const isMobile = useIsMobileViewport()
  const [sessionId, setSessionId] = useState<string | null>(typeof resume?.id === 'string' ? resume.id : null)
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<Turn[]>([])
  const [language, setLanguage] = useState<'vi' | 'en' | undefined>(resume?.language === 'en' ? 'en' : undefined)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now)
  const [invalidDraft, setInvalidDraft] = useState('')
  const [submit] = useState(() => confirmationAttempt())
  const transcript = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDialogElement>(null)
  const latest = turns.at(-1)?.response
  const lang = language ?? latest?.language ?? 'vi'
  const en = lang === 'en'
  const draft = latest?.draft
  const cart = draft?.items ?? latest?.cart ?? []
  const totalQty = cart.reduce((sum, item) => sum + item.quantity, 0)
  const seconds = draft && draft.draftId !== invalidDraft ? remainingSeconds(draft.expiresAt, now) : 0
  const expired = Boolean(draft && !seconds)
  const prompts = latest?.language === lang && latest.quickReplies?.length
    ? latest.quickReplies
    : en
      ? ['Find a table', 'Vegetarian dishes', 'Opening hours', 'My reservations']
      : ['Tìm bàn trống', 'Gợi ý món chay', 'Giờ mở cửa', 'Đơn của tôi']

  useEffect(() => {
    if (!draft) return
    const timer = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [draft])

  useEffect(() => {
    const log = transcript.current
    if (log) log.scrollTop = log.scrollHeight
  }, [turns, busy])

  useEffect(() => {
    if (!isMobile) sheet.current?.close()
  }, [isMobile])

  async function send(message: string, options: ChatOptions = {}) {
    if (busy || !message.trim()) return
    setBusy(true)
    setError('')
    try {
      const response = await sendChatMessage(message.trim(), sessionId, { language, ...options })
      setSessionId(response.sessionId)
      setTurns((previous) => [...previous, { message, response }])
      setNow(Date.now())
      setInput('')
      if (!response.draft || response.actions?.includes('LOGIN_REQUIRED')) sheet.current?.close()
    } catch (cause) {
      sheet.current?.close()
      // A lost edit response leaves us unsure which proposal the server accepted.
      if (draft) {
        setTurns(previous => previous.map(turn => turn.response === latest
          ? { ...turn, response: { ...turn.response, actions: turn.response.actions?.filter(action => action !== 'CONFIRM_DRAFT') } }
          : turn))
      }
      if (cause instanceof ApiRequestError && cause.status === 404) {
        setSessionId(null)
        setTurns([])
        setError(en ? 'Session expired. Please start a new chat.' : 'Phiên đã hết hạn. Bạn hãy bắt đầu hội thoại mới.')
      } else if (cause instanceof ApiRequestError && cause.status === 429) {
        setError((en ? 'Try again in ' : 'Thử lại sau ') + (cause.retryAfter ?? '60') + (en ? ' seconds.' : ' giây.'))
      } else {
        setError(en ? 'Could not update the chat. Try again or use the form.' : 'Chưa cập nhật được hội thoại. Hãy thử lại hoặc dùng biểu mẫu.')
      }
    } finally {
      setBusy(false)
    }
  }

  async function reset() {
    if (busy) return
    setBusy(true)
    try {
      if (sessionId) await deleteChatSession(sessionId)
    } catch (cause) {
      if (!(cause instanceof ApiRequestError && cause.status === 404)) {
        setError(en ? 'Could not clear chat.' : 'Chưa xóa được phiên trên máy chủ.')
        return
      }
    } finally {
      setBusy(false)
    }
    setSessionId(null)
    setTurns([])
    setInput('')
    setError('')
  }

  async function confirm() {
    if (!draft || !canConfirmDraft(latest) || busy || !remainingSeconds(draft.expiresAt, Date.now()) || !seconds) return
    setBusy(true)
    setError('')
    try {
      const order = await submit(draft.draftId, confirmChatDraft)
      if (order) void navigate('/reservations/' + encodeURIComponent(order.code), { replace: true })
    } catch (cause) {
      sheet.current?.close()
      if (cause instanceof ApiRequestError && cause.code === 'ALLERGENS_CHANGED') {
        setTurns(previous => previous.map(turn => ({ ...turn, response: invalidateSelection(turn.response) })))
        setError(en
          ? 'Allergen information changed. Check with staff and select your dishes again.'
          : 'Thông tin dị ứng đã thay đổi. Hãy xác nhận với nhân viên và chọn lại món.')
      } else if (cause instanceof ApiRequestError && cause.status === 410) {
        setInvalidDraft(draft.draftId)
        setError(en ? 'Draft expired or used. Check your reservations.' : 'Nháp đã hết hạn hoặc đã dùng. Hãy kiểm tra Đơn của tôi.')
      } else {
        setError(
          en
            ? 'Could not confirm. Check your bookings before retrying.'
            : bookingError(cause, 'Chưa nhận được xác nhận. Bạn kiểm tra Đơn của tôi trước khi thử lại nhé.'),
        )
      }
    } finally {
      setBusy(false)
    }
  }

  function openForm() {
    if (cart.length) saveBookingCart(chatCart(cart))
    void navigate('/booking', { state: { bookingPrefill: chatPrefill(latest), emptyChatCart: !cart.length } })
  }

  const editor = (
    <DraftPanel
      key={turns.length}
      response={latest}
      language={lang}
      seconds={seconds}
      busy={busy}
      onSend={send}
      confirm={confirm}
      openForm={openForm}
    />
  )

  const statusDotClass = error || latest?.llmUnavailable
    ? 'moc-dot moc-dot-warn'
    : expired
      ? 'moc-dot moc-dot-err'
      : 'moc-dot'

  const statusText = latest?.llmUnavailable
    ? (en ? 'AI offline · Local data' : 'AI tạm vắng · Dữ liệu trực tiếp')
    : expired
      ? (en ? 'Draft expired' : 'Nháp đã hết hạn')
      : isMobile
        ? (en ? 'Ready' : 'Sẵn sàng')
        : (en ? 'Ready · Order created on Confirm' : 'Sẵn sàng · Chỉ tạo đơn khi Xác nhận')

  return (
    <section className={pathname === '/chat' ? 'moc-chat moc-page' : 'moc-chat'} aria-labelledby="chat-title" lang={lang}>
      <div className="moc-room">
        <header className="moc-chat-header">
          <div className="moc-emblem" aria-hidden="true">M</div>
          <div className="moc-header-copy">
            <h2 id="chat-title" tabIndex={-1}>{en ? 'Mộc concierge' : 'Trợ lý Mộc'}</h2>
            <p className="moc-status-line">
              <span className={statusDotClass} aria-hidden="true" />
              <span>{statusText}</span>
            </p>
          </div>
          <div className="moc-locale" role="group" aria-label={en ? 'Conversation language' : 'Ngôn ngữ hội thoại'}>
            {(['vi', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                aria-pressed={lang === code}
                onClick={() => setLanguage(code)}
              >
                {code.toUpperCase()}
              </button>
            ))}
          </div>
          <button
            className="moc-reset"
            type="button"
            disabled={busy || (!sessionId && !turns.length)}
            onClick={reset}
            aria-label={en ? 'New chat' : 'Hội thoại mới'}
          >
            <span aria-hidden="true">↻</span>
            <span className="moc-reset-label">{en ? 'New chat' : 'Hội thoại mới'}</span>
          </button>
        </header>

        {/* Mobile Sticky Summary Strip */}
        <button type="button" className="moc-summary" onClick={() => sheet.current?.showModal()}>
          <span className="moc-summary-left">
            <span
              className={`moc-dot ${expired ? 'moc-dot-err' : draft ? 'moc-dot-info' : 'moc-dot-ok'}`}
              aria-hidden="true"
            />
            <span className="moc-summary-meta">
              <span>
                {draft
                  ? `${draft.table.code} · ${draft.startTime.slice(11, 16)} · ${draft.partySize} ${en ? 'guests' : 'khách'}`
                  : `${totalQty} ${en ? 'dishes in draft' : 'món trong nháp'}`}
              </span>
              {draft && (
                <small>
                  {formatVnd(draft.estimatedTotal, lang)} ·{' '}
                  {seconds
                    ? `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`
                    : (en ? 'Expired' : 'Hết hạn')}
                </small>
              )}
            </span>
          </span>
          <span className="moc-summary-cta">{en ? 'View draft' : 'Xem nháp'}</span>
        </button>

        {/* Conversation Feed */}
        <div ref={transcript} role="log" className="moc-log" aria-label={en ? 'Messages' : 'Hội thoại'} tabIndex={0}>
          <div className="moc-bubble">
            <strong>{en ? 'Welcome to Mộc!' : 'Mộc chào bạn!'}</strong>
            <p>
              {en
                ? 'What are you planning today? Ask about our menu, seating, policies or your next visit.'
                : 'Hôm nay bạn muốn ăn gì? Mình có thể gợi ý món theo khẩu vị, tìm bàn trống, giải đáp chính sách hoặc tra cứu đơn.'}
            </p>
            {!latest && sessionId && (
              <button
                type="button"
                className="moc-outline"
                disabled={busy}
                onClick={() => send(resume?.lookup ? (en ? 'My reservations' : 'Đơn của tôi') : (en ? 'Find a table' : 'Đặt bàn'), { language: lang })}
              >
                {en ? 'Continue after login' : 'Tiếp tục sau đăng nhập'}
              </button>
            )}
          </div>

          {turns.map(({ message, response }, index) => (
            <div key={index} className="moc-turn">
              <p className="moc-mine">{message}</p>
              <div className="moc-bubble" data-intent={response.intent} lang={response.language}>
                <p>{response.reply}</p>

                {response.handoffToStaff && (
                  <div className="moc-notice">
                    <strong>{response.language === 'en' ? 'Contact reception' : 'Liên hệ lễ tân'}</strong>
                    {response.handoffInfo?.hotline && <p className="moc-mono">{response.handoffInfo.hotline}</p>}
                    {response.handoffInfo?.email && <p className="moc-mono">{response.handoffInfo.email}</p>}
                  </div>
                )}

                {response.cards.length > 0 && (
                  <div className="moc-dishes-grid">
                    {response.cards.map((card) => {
                      const alreadyAdded = cart.some((item) => item.menuItemId === card.menuItemId)
                      return (
                        <div key={card.menuItemId} className="moc-dish">
                          <div className="moc-dish-meta">
                            <strong>{card.name}</strong>
                            <b>{card.quantity} × {formatVnd(card.unitPrice, lang)} · {formatVnd(card.total, lang)}</b>
                            <small>
                              {en ? 'Serves ' : 'Khẩu phần '}
                              {card.servingSize}
                              {card.allergens?.length ? ' · ' + card.allergens.join(', ') : ''}
                              {!card.allergensDeclared && (en ? ' · Allergens not declared' : ' · Chưa khai báo dị ứng')}
                            </small>
                          </div>
                          <button
                            className={`moc-dish-btn ${alreadyAdded ? 'moc-dish-btn-added' : ''}`}
                            type="button"
                            disabled={busy || alreadyAdded || response !== latest && Boolean(latest?.handoffToStaff || error)}
                            onClick={() => send((en ? 'Add ' : 'Thêm ') + card.name, { items: changeQuantity(cart, card, card.quantity) })}
                          >
                            {alreadyAdded
                              ? (en ? '✓ Added' : '✓ Đã thêm')
                              : (en ? '+ Add to draft' : '+ Thêm vào nháp')}
                          </button>
                        </div>
                      )
                    })}
                  </div>
                )}

                {response === latest && response.availability && (
                  <div className="moc-slots">
                    {response.availability.tables.map((table) => (
                      <button
                        key={table.id}
                        disabled={busy}
                        type="button"
                        onClick={() => send((en ? 'Table ' : 'Bàn ') + table.code, { tableId: table.id })}
                      >
                        {table.code} · {table.areaName} ({table.capacity})
                      </button>
                    ))}
                    {response.availability.alternatives.map((slot) => (
                      <button
                        key={slot.startTime + slot.areaId}
                        disabled={busy}
                        type="button"
                        onClick={() => send(slot.startTime.slice(0, 10) + ' ' + slot.startTime.slice(11, 16), { areaId: slot.areaId })}
                      >
                        {slot.startTime.slice(11, 16)} · {slot.areaName}
                      </button>
                    ))}
                  </div>
                )}

                {response.orderGuides?.map((guide) => (
                  <Link key={guide.code} className="moc-dish" to={'/reservations/' + encodeURIComponent(guide.code)}>
                    <strong>{guide.code} · {guide.statusText}</strong>
                    {response.reservations?.filter((o) => o.code === guide.code).map((o) => (
                      <span key={o.id} className="moc-mono" style={{ fontSize: 12 }}>
                        {bookingDateTime(o.startTime)} · {o.tableCode}
                      </span>
                    ))}
                    <small>
                      {guide.canCancel && guide.canEditItems
                        ? (en ? 'Edit or cancel by ' : 'Sửa hoặc hủy đến ') + bookingDateTime(guide.changeDeadline)
                        : (en ? 'Changes locked' : 'Đã khóa sửa và hủy')}
                    </small>
                  </Link>
                ))}

                {response.actions?.includes('OPEN_MY_RESERVATIONS') && (
                  <Link className="moc-link" to="/reservations">
                    {en ? 'My reservations' : 'Đơn của tôi'} →
                  </Link>
                )}

                {response.actions?.includes('LOGIN_REQUIRED') && (
                  <Link
                    className="moc-link"
                    to="/login"
                    state={{ from: '/chat', resume: { id: response.sessionId, language: lang, lookup: response.intent === 'LOOKUP' } }}
                  >
                    {en ? 'Sign in to continue' : 'Đăng nhập để tiếp tục'} →
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>

        {busy && (
          <div className="moc-typing" role="status">
            <span className="moc-typing-dots" aria-hidden="true">
              <span /><span /><span />
            </span>
            <span>{en ? 'Checking tables & menu…' : 'Trợ lý đang tìm bàn & gợi ý món…'}</span>
          </div>
        )}

        {(error || latest?.llmUnavailable) && (
          <div className={`moc-notice moc-notice-bar ${error ? 'moc-notice-error' : ''}`} role="status">
            <span>
              {error || (en ? 'AI temporarily offline · Using restaurant data' : 'AI tạm vắng · Đang dùng dữ liệu nhà hàng')}
            </span>
            <span className="moc-notice-actions">
              {error && draft && (
                <Link className="moc-link" to="/reservations">{en ? 'My reservations' : 'Đơn của tôi'}</Link>
              )}
              <button className="moc-link" type="button" disabled={busy} onClick={openForm}>
                {en ? 'Open form →' : 'Mở biểu mẫu →'}
              </button>
            </span>
          </div>
        )}

        <div className="moc-chips">
          {prompts.map((prompt) => (
            <button type="button" key={prompt} disabled={busy} onClick={() => send(prompt)}>
              {prompt}
            </button>
          ))}
        </div>

        <form className="moc-compose" onSubmit={(event) => { event.preventDefault(); void send(input) }}>
          <input
            id="chat-message"
            maxLength={500}
            disabled={busy}
            value={input}
            onChange={(event) => setInput(event.target.value)}
            aria-label={en ? 'Message' : 'Tin nhắn'}
            placeholder={en ? 'Ask about dishes, tables…' : 'Hỏi món, tìm bàn, chính sách…'}
          />
          <button className="moc-solid" disabled={busy || !input.trim()}>
            {en ? 'Send' : 'Gửi'} ↗
          </button>
        </form>
      </div>

      {/* Render exactly one DraftPanel instance based on viewport */}
      {!isMobile && <aside>{editor}</aside>}

      <dialog ref={sheet} className="moc-sheet" aria-label={en ? 'Booking draft' : 'Nháp đặt bàn'}>
        <div className="moc-sheet-handle" aria-hidden="true" />
        <button type="button" onClick={() => sheet.current?.close()} className="moc-close" aria-label={en ? 'Close' : 'Đóng'}>
          ×
        </button>
        <div className="moc-sheet-scroll">{isMobile && editor}</div>
      </dialog>
    </section>
  )
}
