import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import { confirmChatDraft, deleteChatSession, sendChatMessage } from '../../api/chatApi'
import { ApiRequestError } from '../../api/httpClient'
import type { ChatOptions, ChatResponse } from '../../types/api'
import { bookingDateTime, bookingError } from '../../utils/booking'
import { saveBookingCart } from '../../utils/bookingCart'
import { alternativeSlots, chatFailure, clearStoredChat, draftSelection, readStoredChat, saveStoredChat, welcomePrompts, dishPresentation, receptionLinks, canConfirmDraft, changeQuantity, chatCart, chatPrefill, confirmationAttempt, invalidateSelection, remainingSeconds } from '../../utils/chat'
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

export default function ChatPanel({ ownerKey = 'guest' }: { ownerKey?: string }) {
  const navigate = useNavigate()
  const { state, pathname } = useLocation()
  const resume = state?.resume
  const isMobile = useIsMobileViewport()
  const [initialStored] = useState(() => {
    const saved = readStoredChat(ownerKey)
    if (!saved) return null
    if (typeof resume?.id === 'string' && saved.sessionId && saved.sessionId !== resume.id) return null
    return saved
  })
  const [sessionId, setSessionId] = useState<string | null>(() =>
    typeof resume?.id === 'string' ? resume.id : initialStored?.sessionId ?? null)
  const [input, setInput] = useState('')
  const [turns, setTurns] = useState<Turn[]>(() => initialStored?.turns ?? [])
  const [language, setLanguage] = useState<'vi' | 'en' | undefined>(() =>
    resume?.language === 'en' ? 'en' : initialStored?.language)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [sessionExpired, setSessionExpired] = useState(false)
  const [retryAt, setRetryAt] = useState(0)
  const [retry, setRetry] = useState<{ message: string; options: ChatOptions } | null>(null)
  const inFlight = useRef(false)
  const composer = useRef<HTMLInputElement>(null)
  const summary = useRef<HTMLButtonElement>(null)
  const closeSheet = useRef<HTMLButtonElement>(null)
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
  const waiting = Math.max(0, Math.ceil((retryAt - now) / 1000))
  const coolingDown = waiting > 0
  const blocked = busy || coolingDown || sessionExpired
  const welcome = welcomePrompts(en, new Date(now))
  const prompts = latest?.language === lang && latest.quickReplies?.length
    ? latest.quickReplies
    : welcome.shortcuts

  useEffect(() => {
    if (!draft && !coolingDown && latest) return
    const timer = window.setInterval(() => setNow(Date.now()), draft || coolingDown ? 1000 : 60000)
    return () => window.clearInterval(timer)
  }, [draft, latest, coolingDown])

  useEffect(() => {
    const log = transcript.current
    if (log) log.scrollTop = turns.length ? log.scrollHeight : 0
  }, [turns, busy])

  useEffect(() => {
    if (!isMobile) sheet.current?.close()
  }, [isMobile])

  useEffect(() => {
    if (sessionExpired) {
      clearStoredChat(ownerKey)
      return
    }
    saveStoredChat(ownerKey, { sessionId, turns, language })
  }, [ownerKey, sessionId, turns, language, sessionExpired])

  async function send(message: string, options: ChatOptions = {}) {
    if (blocked || inFlight.current || !message.trim()) return
    inFlight.current = true
    setRetry(null)
    setBusy(true)
    setError('')
    try {
      const response = await sendChatMessage(message.trim(), sessionId, { language, ...options })
      setSessionId(response.sessionId)
      setTurns((previous) => [...previous, { message, response }])
      setNow(Date.now())
      if (message === input) setInput('')
      if (!response.draft || response.actions?.includes('LOGIN_REQUIRED')) sheet.current?.close()
      else if (sheet.current?.open) closeSheet.current?.focus()
    } catch (cause) {
      sheet.current?.close()
      const failure = chatFailure(cause, en)
      setError(failure.message)
      // A lost edit response leaves us unsure which proposal the server accepted.
      if (draft && failure.kind !== 'rate') {
        setTurns(previous => previous.map(turn => turn.response === latest
          ? { ...turn, response: { ...turn.response, actions: turn.response.actions?.filter(action => action !== 'CONFIRM_DRAFT') } }
          : turn))
      }
      if (failure.kind === 'expired') {
        clearStoredChat(ownerKey)
        setSessionId(null)
        setTurns([])
        setSessionExpired(true)
      } else if (failure.kind === 'rate' || failure.kind === 'retry') {
        setRetry({ message, options })
        setNow(Date.now())
        setRetryAt(failure.kind === 'rate' ? failure.until : 0)
      }
    } finally {
      inFlight.current = false
      setBusy(false)
    }
  }

  async function reset() {
    if (inFlight.current) return
    inFlight.current = true
    setBusy(true)
    setRetry(null)
    try {
      if (sessionId) await deleteChatSession(sessionId)
    } catch (cause) {
      if (!(cause instanceof ApiRequestError && cause.code === 'CHAT_SESSION_NOT_FOUND')) {
        const failure = chatFailure(cause, en)
        if (failure.kind === 'rate') {
          setNow(Date.now())
          setRetryAt(failure.until)
        }
        setError(en ? 'Could not clear chat.' : 'Chưa xóa được phiên trên máy chủ.')
        return
      }
    } finally {
      inFlight.current = false
      setBusy(false)
    }
    clearStoredChat(ownerKey)
    setSessionExpired(false)
    setNow(Date.now())
    setSessionId(null)
    setTurns([])
    setInput('')
    setError('')
    if (resume) void navigate(pathname, { replace: true, state: null })
    requestAnimationFrame(() => composer.current?.focus())
  }

  async function confirm() {
    if (!draft || !canConfirmDraft(latest) || blocked || inFlight.current || !remainingSeconds(draft.expiresAt, Date.now()) || !seconds) return
    inFlight.current = true
    setRetry(null)
    setBusy(true)
    setError('')
    try {
      const order = await submit(draft.draftId, confirmChatDraft)
      if (order) {
        clearStoredChat(ownerKey)
        void navigate('/reservations/' + encodeURIComponent(order.code), { replace: true })
      }
    } catch (cause) {
      sheet.current?.close()
      const failure = chatFailure(cause, en)
      if (failure.kind === 'rate') {
        setNow(Date.now())
        setRetryAt(failure.until)
        setError(failure.message)
      } else if (cause instanceof ApiRequestError && cause.code === 'ALLERGENS_CHANGED') {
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
      inFlight.current = false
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
      blocked={blocked}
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

  const statusText = error
    ? (en ? 'Needs attention' : 'Cần kiểm tra')
    : latest?.llmUnavailable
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
            disabled={busy || coolingDown || (!sessionId && !turns.length && !error)}
            onClick={reset}
            aria-label={en ? 'New chat' : 'Hội thoại mới'}
          >
            <span aria-hidden="true">↻</span>
            <span className="moc-reset-label">{en ? 'New chat' : 'Hội thoại mới'}</span>
          </button>
        </header>

        {/* Mobile Sticky Summary Strip */}
        <button ref={summary} type="button" className="moc-summary" aria-haspopup="dialog" aria-controls="moc-draft-sheet"
          onClick={() => {
            sheet.current?.showModal()
            closeSheet.current?.focus()
          }}
        >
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
        <div ref={transcript} role="log" aria-live="polite" aria-relevant="additions" className="moc-log" aria-label={en ? 'Messages' : 'Hội thoại'} tabIndex={0}>
          {sessionExpired && (
            <div className="moc-bubble">
              <strong>{error}</strong>
              <button className="moc-outline" type="button" disabled={busy} onClick={reset}>
                {en ? 'New chat' : 'Hội thoại mới'}
              </button>
            </div>
          )}
          {!latest && !sessionExpired && (
            <div className="moc-bubble moc-welcome">
              <strong>{en ? 'Welcome to Mộc' : 'Mộc chào bạn'}</strong>
              <ul>
                <li>{en ? 'Choose dishes and combos within your budget' : 'Tư vấn món và combo theo ngân sách'}</li>
                <li>{en ? 'Find a table and save a booking draft' : 'Tìm bàn trống và lưu nháp đặt bàn'}</li>
                <li>{en ? 'Check policies and look up your bookings' : 'Giải đáp chính sách và tra cứu đơn'}</li>
              </ul>
              <div className="moc-meal">
                {welcome.meal.map(prompt => (
                  <button type="button" key={prompt} disabled={blocked} onClick={() => send(prompt)}>{prompt}</button>
                ))}
              </div>
              {sessionId && (
                <button
                  type="button"
                  className="moc-outline"
                  disabled={blocked}
                  onClick={() => send(resume?.lookup ? (en ? 'My reservations' : 'Đơn của tôi') : (en ? 'Find a table' : 'Đặt bàn'), { language: lang })}
                >
                  {en ? 'Continue after login' : 'Tiếp tục sau đăng nhập'}
                </button>
              )}
            </div>
          )}

          {turns.map(({ message, response }, index) => (
            <div key={index} className="moc-turn">
              <p className="moc-mine">{message}</p>
              <div className="moc-bubble" data-intent={response.intent} lang={response.language}>
                <p>{response.reply}</p>

                {response.handoffToStaff && (
                  <div className="moc-notice">
                    <strong>{response.language === 'en' ? 'Contact reception' : 'Liên hệ lễ tân'}</strong>
                    {receptionLinks(response).map(({ href, label }) => (
                      <a className="moc-contact" key={href} href={href}>{label}</a>
                    ))}
                  </div>
                )}

                {response.cards.length > 0 && (
                  <div className="moc-dishes-grid">
                    {response.cards.map((card) => {
                      const { image, badges } = dishPresentation(card, response.language === 'en')
                      const alreadyAdded = cart.some((item) => item.menuItemId === card.menuItemId)
                      return (
                        <div key={card.menuItemId} className="moc-dish">
                          <div className="moc-dish-meta">
                            <div className="moc-dish-heading">
                              {image && (
                                <img key={image} src={image} alt="" width="56" height="56"
                                  onError={(event) => { event.currentTarget.hidden = true }} />
                              )}
                              <div>
                                <strong>{card.name}</strong>
                                {badges.length > 0 && (
                                  <div className="moc-badges">
                                    {badges.map(({ tone, label }) => <span key={tone} data-tone={tone}>{label}</span>)}
                                  </div>
                                )}
                              </div>
                            </div>
                            {card.description && <span className="moc-dish-description">{card.description}</span>}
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
                            disabled={blocked || alreadyAdded || response !== latest && Boolean(latest?.handoffToStaff || error)}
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
                        disabled={blocked}
                        type="button"
                        onClick={() => {
                          const availability = response.availability!
                          const choice = draftSelection(availability.startTime, availability.partySize, table.areaId, en, table)
                          void send(choice.message, choice.options)
                        }}
                      >
                        {table.code} · {table.areaName} ({table.capacity})
                      </button>
                    ))}
                    {alternativeSlots(response.availability).map((slot) => (
                      <button
                        key={slot.startTime + slot.areaId}
                        disabled={blocked}
                        type="button"
                        onClick={() => {
                          const choice = draftSelection(slot.startTime, response.availability!.partySize, slot.areaId, en)
                          void send(choice.message, choice.options)
                        }}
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
          <div className="moc-typing" role="status" aria-live="polite">
            <span className="moc-typing-dots" aria-hidden="true">
              <span /><span /><span />
            </span>
            <span>{en ? 'Checking tables & menu…' : 'Trợ lý đang tìm bàn & gợi ý món…'}</span>
          </div>
        )}

        {!busy && !sessionExpired && (error || coolingDown || latest?.llmUnavailable) && (
          <div className={`moc-notice moc-notice-bar ${error ? 'moc-notice-error' : ''}`}>
            <span role="status" aria-live={coolingDown ? 'off' : 'polite'}>
              {waiting > 0
                ? (en ? 'Too many requests. Try again in ' + waiting + ' seconds.' : 'Quá nhiều yêu cầu. Thử lại sau ' + waiting + ' giây.')
                : error || (en ? 'AI temporarily offline · Using restaurant data' : 'AI tạm vắng · Đang dùng dữ liệu nhà hàng')}
            </span>
            <span className="moc-notice-actions">
              {retry && !waiting && (
                <button className="moc-link" type="button" onClick={() => send(retry.message, retry.options)}>
                  {en ? 'Retry' : 'Thử lại'}
                </button>
              )}
              {error && draft && (
                <Link className="moc-link" to="/reservations">{en ? 'My reservations' : 'Đơn của tôi'}</Link>
              )}
              <button className="moc-link" type="button" onClick={openForm}>
                {en ? 'Open booking form →' : 'Mở biểu mẫu đặt bàn →'}
              </button>
            </span>
          </div>
        )}

        <div className="moc-chips">
          {prompts.map((prompt) => (
            <button type="button" key={prompt} disabled={blocked} onClick={() => send(prompt)}>
              {prompt}
            </button>
          ))}
        </div>

        <form className="moc-compose" onSubmit={(event) => { event.preventDefault(); void send(input) }}>
          <input
            ref={composer}
            id="chat-message"
            maxLength={500}
            readOnly={busy || sessionExpired}
            value={input}
            onChange={(event) => { setInput(event.target.value); setRetry(null) }}
            aria-label={en ? 'Message' : 'Tin nhắn'}
            placeholder={en ? 'Ask about dishes, tables…' : 'Hỏi món, tìm bàn, chính sách…'}
          />
          <button className="moc-solid" disabled={blocked || !input.trim()}>
            {en ? 'Send' : 'Gửi'} ↗
          </button>
        </form>
      </div>

      {/* Render exactly one DraftPanel instance based on viewport */}
      {!isMobile && <aside>{editor}</aside>}

      <dialog ref={sheet} id="moc-draft-sheet" className="moc-sheet" aria-label={en ? 'Booking draft' : 'Nháp đặt bàn'}
        onClose={() => (isMobile ? summary.current : composer.current)?.focus()}
        onCancel={(event) => { event.preventDefault(); event.currentTarget.close() }}
      >
        <div className="moc-sheet-handle" aria-hidden="true" />
        <button ref={closeSheet} type="button" onClick={() => sheet.current?.close()} className="moc-close" aria-label={en ? 'Close' : 'Đóng'}>
          ×
        </button>
        <div className="moc-sheet-state" role="status" aria-live="polite">
          {busy ? (en ? 'Updating…' : 'Đang cập nhật…') : (en ? 'Review before confirming' : 'Kiểm tra trước khi xác nhận')}
        </div>
        <div className="moc-sheet-scroll">{isMobile && editor}</div>
      </dialog>
    </section>
  )
}
