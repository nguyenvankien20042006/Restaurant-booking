import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router'
import { getCurrentUser } from './api/authApi'
import { checkConnection } from './api/healthApi'
import type { ConnectionStatus } from './types/api'
import ChatPanel from './components/chat/ChatPanel'
import AdminFloorPage from './pages/AdminFloorPage'
import AdminMenuPage from './pages/AdminMenuPage'
import AdminUsersPage from './pages/AdminUsersPage'
import BookingPage from './pages/BookingPage'
import FloorPage from './pages/FloorPage'
import LoginPage from './pages/LoginPage'
import MenuPage from './pages/MenuPage'
import MyReservationsPage from './pages/MyReservationsPage'
import ProfilePage from './pages/ProfilePage'
import RegisterPage from './pages/RegisterPage'
import ReservationDetailPage from './pages/ReservationDetailPage'
import StaffMenuAvailabilityPage from './pages/StaffMenuAvailabilityPage'
import StaffCheckInPage from './pages/StaffCheckInPage'
import StaffFloorMapPage from './pages/StaffFloorMapPage'
import StaffReservationDetailPage from './pages/StaffReservationDetailPage'
import StaffReservationsPage from './pages/StaffReservationsPage'
import { endAuthSession, updateAuthUser } from './stores/authSession'
import { useAuthStore } from './stores/useAuthStore'
import type { UserRole } from './types/auth'
import { saveBookingCart } from './utils/bookingCart'
import './App.css'
import './components/account/AccountPages.css'
import './components/menu/MenuPages.css'
import './components/floor/FloorPages.css'
import './components/booking/BookingPages.css'

const messages: Record<ConnectionStatus, string> = {
  checking: 'Đang kiểm tra kết nối…',
  connected: 'Đã kết nối với máy chủ.',
  unavailable: 'Không thể kết nối với máy chủ.',
}

function HomePage() {
  const [status, setStatus] = useState<ConnectionStatus>('checking')
  const [attempt, setAttempt] = useState(0)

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
      <header className="home-hero">
        <div className="home-hero-copy">
          <span className="home-hero-eyebrow">Nhà hàng Mộc · Ẩm thực Việt</span>
          <h1 id="home-title">Đặt bàn nhà hàng</h1>
          <p>Khám phá thực đơn tinh tuyển, xem sơ đồ bàn theo khu vực hoặc trò chuyện cùng trợ lý đặt bàn nhanh.</p>
        </div>
        <div className="home-hero-actions">
          <Link className="home-hero-cta home-hero-cta--ghost" to="/menu">Xem thực đơn</Link>
          <Link className="home-hero-cta home-hero-cta--amber" to="/booking">Đặt bàn ngay</Link>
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

      <ChatPanel />
    </section>
  )
}

function destination(role: UserRole, from: unknown) {
  if (role === 'CUSTOMER' && typeof from === 'string'
    && (from === '/booking' || from === '/reservations' || /^\/reservations\/[A-Za-z0-9-]+$/.test(from))) return from
  if (from === '/profile' || ((from === '/admin/users' || from === '/admin/menu' || from === '/admin/floor') && role === 'ADMIN')
    || ((from === '/staff' || from === '/staff/menu' || from === '/staff/check-in' || from === '/staff/floor-map'
      || (typeof from === 'string' && /^\/staff\/reservations\/[0-9]+$/.test(from))) && role !== 'CUSTOMER')) return from
  if (role === 'ADMIN') return '/admin/users'
  if (role === 'RECEPTIONIST') return '/staff'
  return '/profile'
}

function App() {
  const { session, user } = useAuthStore()
  const token = session?.token
  const [attempt, setAttempt] = useState(0)
  const [failedToken, setFailedToken] = useState<string>()
  const location = useLocation()
  const navigate = useNavigate()
  const main = useRef<HTMLElement>(null)
  const lastPath = useRef(location.pathname)

  useEffect(() => {
    if (lastPath.current !== location.pathname) {
      main.current?.focus()
      lastPath.current = location.pathname
    }
  }, [location.pathname])

  useEffect(() => {
    if (!session) return
    const timer = window.setTimeout(() => endAuthSession(session.token, 'expired'),
      Math.max(0, session.expiresAt - Date.now()))
    return () => window.clearTimeout(timer)
  }, [session])

  useEffect(() => {
    if (!token || user) return
    const controller = new AbortController()
    void getCurrentUser(controller.signal).then(
      (account) => {
        if (!controller.signal.aborted) updateAuthUser(token, account)
      },
      () => {
        if (!controller.signal.aborted) setFailedToken(token)
      },
    )
    return () => controller.abort()
  }, [token, user, attempt])

  function signOut() {
    saveBookingCart([])
    endAuthSession()
    void navigate('/login', { replace: true })
  }

  function restoreNotice() {
    if (failedToken !== token) return <p role="status">Đang kiểm tra phiên đăng nhập…</p>
    return (
      <section className="account-card account-card--auth">
        <h1>Chưa thể kiểm tra phiên đăng nhập</h1>
        <p>Kiểm tra kết nối rồi thử lại.</p>
        <div className="account-actions">
          <button className="account-button account-button--primary" type="button" onClick={() => {
            setFailedToken(undefined)
            setAttempt((value) => value + 1)
          }}>Thử lại</button>
          <button className="account-button" type="button" onClick={signOut}>Đăng xuất</button>
        </div>
      </section>
    )
  }

  function guestPage(page: React.ReactNode) {
    if (user) {
      const target = destination(user.role, location.state?.from)
      const state = target === '/booking' ? { bookingDraft: location.state?.bookingDraft } : undefined
      return <Navigate replace to={target} state={state} />
    }
    return session ? restoreNotice() : page
  }

  function protectedPage(page: (account: NonNullable<typeof user>, accessToken: string) => React.ReactNode,
    allowed?: UserRole[]) {
    if (!session) return <Navigate replace to="/login" state={{ from: location.pathname }} />
    if (!user) return restoreNotice()
    if (allowed && !allowed.includes(user.role)) {
      return (
        <section className="account-card account-card--auth">
          <h1>Bạn không có quyền truy cập</h1>
          <Link to="/profile">Về hồ sơ cá nhân</Link>
        </section>
      )
    }
    return page(user, session.token)
  }

  return (
    <>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <header className="site-header">
        <div className="site-header-inner">
          <Link className="site-brand" to="/">
            <span className="site-brand-mark" aria-hidden="true">M</span>
            <span>Nhà hàng Mộc</span>
          </Link>
          <nav aria-label="Điều hướng chính" className="site-nav">
            <NavLink to="/menu">Thực đơn</NavLink>
            <NavLink to="/booking">Đặt bàn</NavLink>
            <NavLink to="/tables">Khu vực và bàn</NavLink>
            {user && (
              <>
                {user.role !== 'CUSTOMER' && <NavLink to="/staff">Quầy lễ tân</NavLink>}
                {user.role === 'ADMIN' && <NavLink to="/admin/users">Quản trị</NavLink>}
                {user.role === 'ADMIN' && <NavLink to="/admin/menu">Quản trị thực đơn</NavLink>}
                {user.role === 'ADMIN' && <NavLink to="/admin/floor">Quản lý khu vực và bàn</NavLink>}
                {user.role === 'CUSTOMER' && <NavLink to="/reservations">Đơn của tôi</NavLink>}
                <NavLink to="/profile">Hồ sơ</NavLink>
                <button type="button" className="account-button site-signout" onClick={signOut}>Đăng xuất</button>
              </>
            )}
            {!session && (
              <>
                <NavLink to="/login">Đăng nhập</NavLink>
                <NavLink to="/register">Đăng ký</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>
      <main ref={main} className="site-main" id="main-content" tabIndex={-1}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/menu" element={<MenuPage />} />
          <Route path="/tables" element={<FloorPage />} />
          <Route path="/booking" element={<BookingPage user={user} sessionNotice={session && !user ? restoreNotice() : null} />} />
          <Route path="/reservations" element={protectedPage((account) =>
            <MyReservationsPage key={account.id} />, ['CUSTOMER'])} />
          <Route path="/reservations/:code" element={protectedPage((account) =>
            <ReservationDetailPage key={`${account.id}:${location.pathname}`} />, ['CUSTOMER'])} />
          <Route path="/login" element={guestPage(<LoginPage />)} />
          <Route path="/register" element={guestPage(<RegisterPage />)} />
          <Route path="/profile" element={protectedPage((account, accessToken) =>
            <ProfilePage key={account.id} user={account} token={accessToken} />)} />
          <Route path="/admin/users" element={protectedPage((account) =>
            <AdminUsersPage key={account.id} user={account} />, ['ADMIN'])} />
          <Route path="/admin/menu" element={protectedPage((account) =>
            <AdminMenuPage key={account.id} />, ['ADMIN'])} />
          <Route path="/admin/floor" element={protectedPage((account) =>
            <AdminFloorPage key={account.id} />, ['ADMIN'])} />
          <Route path="/staff/menu" element={protectedPage((account) =>
            <StaffMenuAvailabilityPage key={account.id} />, ['RECEPTIONIST', 'ADMIN'])} />
          <Route path="/staff" element={protectedPage((account) =>
            <StaffReservationsPage key={account.id} />, ['RECEPTIONIST', 'ADMIN'])} />
          <Route path="/staff/check-in" element={protectedPage((account) =>
            <StaffCheckInPage key={account.id} />, ['RECEPTIONIST', 'ADMIN'])} />
          <Route path="/staff/floor-map" element={protectedPage((account) =>
            <StaffFloorMapPage key={account.id} />, ['RECEPTIONIST', 'ADMIN'])} />
          <Route path="/staff/reservations/:id" element={protectedPage((account) =>
            <StaffReservationDetailPage key={`${account.id}:${location.pathname}`} />, ['RECEPTIONIST', 'ADMIN'])} />
          <Route path="*" element={
            <section className="account-card account-card--auth">
              <h1>Trang không tồn tại</h1>
              <Link to="/">Về trang chủ</Link>
            </section>
          } />
        </Routes>
      </main>
    </>
  )
}

export default App
