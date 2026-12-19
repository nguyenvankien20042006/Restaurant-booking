import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { checkConnection } from '../api/healthApi'
import ChatPanel from '../components/chat/ChatPanel'
import '../components/home/HomePages.css'
import { RolePortalSection } from '../components/home/RolePortalSection'
import { useAuthStore } from '../stores/useAuthStore'
import type { ConnectionStatus } from '../types/api'

const messages: Record<ConnectionStatus, string> = {
  checking: 'Đang kiểm tra kết nối…',
  connected: 'Đã kết nối với máy chủ.',
  unavailable: 'Không thể kết nối với máy chủ.',
}

export default function HomePage() {
  const { user } = useAuthStore()
  const [status, setStatus] = useState<ConnectionStatus>('checking')
  const [attempt, setAttempt] = useState(0)
  const [heroImageFailed, setHeroImageFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(5000)])

    void checkConnection(signal).then((result) => {
      if (!controller.signal.aborted) setStatus(result)
    })

    return () => controller.abort()
  }, [attempt])

  function retry() {
    setStatus('checking')
    setAttempt((previous) => previous + 1)
  }

  return (
    <section className="home-page" aria-labelledby="home-title">
      <header className="home-hero-split">
        <div className="home-hero-copy">
          <h1 id="home-title">Trải nghiệm ẩm thực Mộc</h1>
          <p>
            Đặt bàn trước theo khung giờ, xem thực đơn kèm thông tin dị ứng minh bạch, hoặc trò chuyện cùng trợ lý gợi ý món theo khẩu vị.
          </p>
          <div className="home-hero-actions">
            <Link className="home-hero-cta home-hero-cta--ghost" to="/menu">Xem thực đơn</Link>
            <Link className="home-hero-cta home-hero-cta--amber" to="/booking">Đặt bàn ngay</Link>
          </div>
        </div>
        <div className="home-hero-media">
          {!heroImageFailed ? (
            <img
              src="/images/moc-hero-space.jpg"
              alt="Không gian Nhà hàng Mộc"
              decoding="async"
              onError={() => setHeroImageFailed(true)}
            />
          ) : (
            <div className="home-hero-media-fallback" aria-hidden="true">
              <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 17h18" />
                <path d="M5 17a7 7 0 0 1 14 0" />
                <path d="M12 7V5" />
              </svg>
            </div>
          )}
        </div>
      </header>

      <div className="account-card home-status-bar">
        <p className="connection-status" data-status={status} role="status">
          {messages[status]}
        </p>
        <button type="button" className="account-button" onClick={retry} disabled={status === 'checking'}>
          Kiểm tra lại
        </button>
      </div>

      <RolePortalSection currentRole={user?.role} />

      <ChatPanel />
    </section>
  )
}
