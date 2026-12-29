import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router'
import { getCurrentUser } from './api/authApi'
import RouteErrorBoundary from './components/navigation/RouteErrorBoundary'
import SiteNavigation, { RoleSidebar } from './components/navigation/SiteNavigation'
import ChatPanel from './components/chat/ChatPanel'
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
import { clearBookingProgress, saveBookingCart } from './utils/bookingCart'
import { clearStoredChat } from './utils/chat'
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
    && (from === '/chat' || from === '/booking' || from === '/reservations' || /^\/reservations\/[A-Za-z0-9-]+$/.test(from))) return from
  if (from === '/profile' || ((from === '/admin/users' || from === '/admin/menu' || from === '/admin/floor') && role === 'ADMIN')
    || ((from === '/staff' || from === '/staff/menu' || from === '/staff/check-in' || from === '/staff/floor-map'
      || (typeof from === 'string' && /^\/staff\/reservations\/[0-9]+$/.test(from))) && role !== 'CUSTOMER')) return from
  if (role === 'ADMIN') return '/admin/users'
  if (role === 'RECEPTIONIST') return '/staff'
  return '/menu'
}

function App() {
  const { session, user } = useAuthStore()
  const token = session?.token
  const [attempt, setAttempt] = useState(0)
  const [failedToken, setFailedToken] = useState<string>()
  const [signedOutPath, setSignedOutPath] = useState<string | null>(null)
  const location = useLocation()
  const navigate = useNavigate()
  const main = useRef<HTMLElement>(null)
  const lastPath = useRef(location.pathname)

  useEffect(() => {
    if (lastPath.current !== location.pathname) {
      const chatHeading = location.pathname === '/' && location.hash === '#chat-title'
        ? document.getElementById('chat-title') : null
      if (chatHeading) {
        chatHeading.focus()
      } else {
        main.current?.focus({ preventScroll: true })
        window.scrollTo({ top: 0, behavior: 'auto' })
      }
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
    setSignedOutPath(location.pathname)
    saveBookingCart([])
    clearBookingProgress()
    clearStoredChat(user ? String(user.id) : 'guest')
    endAuthSession()
    void navigate('/login', { replace: true, state: null })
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
      const state = target === '/booking' ? { bookingDraft: location.state?.bookingDraft }
        : target === '/chat' ? { resume: location.state?.resume } : undefined
      return <Navigate replace to={target} state={state} />
    }
    return session ? restoreNotice() : page
  }

  function protectedPage(page: (account: NonNullable<typeof user>, accessToken: string) => React.ReactNode,
    allowed?: UserRole[]) {
    if (!session) {
      return (
        <Navigate
          replace
          to="/login"
          state={signedOutPath === location.pathname ? null : { from: location.pathname }}
        />
      )
    }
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

  const path = location.pathname.toLowerCase()
  const isHome = path === '/'
  const inStaffOrAdmin = Boolean(
    user && (
      ((user.role === 'RECEPTIONIST' || user.role === 'ADMIN') && (path === '/staff' || path.startsWith('/staff/')))
      || (user.role === 'ADMIN' && path.startsWith('/admin/'))
    ),
  )

  const mainContent = (
    <RouteErrorBoundary key={location.pathname}>
      <Suspense fallback={<p className="account-feedback" role="status">Đang tải trang…</p>}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/chat" element={session && !user ? restoreNotice() : <ChatPanel key={user?.id ?? 'guest'} ownerKey={user ? String(user.id) : 'guest'} />} />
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
  )

  return (
    <div className="min-h-screen flex flex-col relative">
      <div
        aria-hidden="true"
        className="fixed inset-0 z-0 pointer-events-none overflow-hidden select-none"
      >
        <img
          src="/images/bg_nha_hang_moc_warm.jpg"
          alt=""
          decoding="async"
          className="w-full h-full object-cover object-center scale-105 blur-[7px]"
        />
        <div
          className={
            inStaffOrAdmin
              ? 'absolute inset-0 bg-[#FAF5EC]/80'
              : 'absolute inset-0 bg-gradient-to-b from-[#F5ECE0]/50 via-[#EFE3D2]/45 to-[#E7D9C6]/55'
          }
        />
      </div>
      <a className="skip-link" href="#main-content">Đến nội dung chính</a>
      <SiteNavigation key={location.pathname} pathname={location.pathname}
        role={user?.role} hasSession={Boolean(session)} onSignOut={signOut} />
      {inStaffOrAdmin ? (
        <div className="relative z-10 flex-1 flex flex-col lg:flex-row">
          <RoleSidebar pathname={location.pathname} role={user?.role} />
          <main
            ref={main}
            className="flex-1 p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-md min-w-0 focus:outline-none"
            id="main-content"
            tabIndex={-1}
          >
            {mainContent}
          </main>
        </div>
      ) : (
        <main
          ref={main}
          className={
            isHome
              ? 'relative z-10 flex-1 flex flex-col focus:outline-none'
              : 'relative z-10 flex-1 max-w-7xl w-full mx-auto px-4 md:px-gutter-lg py-gutter-lg flex flex-col gap-gutter-md focus:outline-none'
          }
          id="main-content"
          tabIndex={-1}
        >
          {mainContent}
        </main>
      )}
    </div>
  )
}

export default App
