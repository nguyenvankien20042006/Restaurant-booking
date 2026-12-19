import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { getCurrentUser } from './api/authApi'
import RouteErrorBoundary from './components/navigation/RouteErrorBoundary'
import SiteNavigation from './components/navigation/SiteNavigation'
import BookingPage from './pages/BookingPage'
import FloorPage from './pages/FloorPage'
import HomePage from './pages/HomePage'
import LoginPage from './pages/LoginPage'
import MenuPage from './pages/MenuPage'
import MyReservationsPage from './pages/MyReservationsPage'
import ProfilePage from './pages/ProfilePage'
import RegisterPage from './pages/RegisterPage'
import ReservationDetailPage from './pages/ReservationDetailPage'
import { endAuthSession, updateAuthUser } from './stores/authSession'
import { useAuthStore } from './stores/useAuthStore'
import type { UserRole } from './types/auth'
import { saveBookingCart } from './utils/bookingCart'
import './App.css'
import './components/account/AccountPages.css'
import './components/menu/MenuPages.css'
import './components/floor/FloorPages.css'
import './components/booking/BookingPages.css'

const AdminFloorPage = lazy(() => import('./pages/AdminFloorPage'))
const AdminMenuPage = lazy(() => import('./pages/AdminMenuPage'))
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'))
const StaffMenuAvailabilityPage = lazy(() => import('./pages/StaffMenuAvailabilityPage'))
const StaffCheckInPage = lazy(() => import('./pages/StaffCheckInPage'))
const StaffFloorMapPage = lazy(() => import('./pages/StaffFloorMapPage'))
const StaffReservationDetailPage = lazy(() => import('./pages/StaffReservationDetailPage'))
const StaffReservationsPage = lazy(() => import('./pages/StaffReservationsPage'))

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
      const chatHeading = location.pathname === '/' && location.hash === '#chat-title'
        ? document.getElementById('chat-title') : null
      if (chatHeading) chatHeading.focus()
      else main.current?.focus()
      lastPath.current = location.pathname
    }
  }, [location.hash, location.pathname])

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
      <SiteNavigation key={location.pathname} pathname={location.pathname}
        role={user?.role} hasSession={Boolean(session)} onSignOut={signOut} />
      <main ref={main} className="site-main" id="main-content" tabIndex={-1}>
        <RouteErrorBoundary key={location.pathname}>
          <Suspense fallback={<p className="account-feedback" role="status">Đang tải trang…</p>}>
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
          </Suspense>
        </RouteErrorBoundary>
      </main>
    </>
  )
}

export default App
