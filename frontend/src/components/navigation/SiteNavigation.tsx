import { useRef, useState } from 'react'
import { Link, NavLink } from 'react-router'
import type { UserRole } from '../../types/auth'

type SiteNavigationProps = {
  pathname: string
  role?: UserRole
  hasSession: boolean
  onSignOut: () => void
}

function customerNavLinkClass({ isActive }: { isActive: boolean }) {
  return isActive
    ? 'font-label text-label-lg text-amber-300 border-b-2 border-amber-400 pb-0.5 whitespace-nowrap'
    : 'font-label text-label-lg text-emerald-100/80 hover:text-amber-300 transition-colors whitespace-nowrap'
}

function sidebarNavLinkClass(isActive: boolean) {
  return isActive
    ? 'px-3.5 py-2.5 rounded-xl bg-white/15 text-amber-300 border-l-4 border-amber-400 font-label text-label-md whitespace-nowrap shadow-sm'
    : 'px-3.5 py-2.5 rounded-xl text-emerald-100/80 hover:bg-white/10 hover:text-white font-label text-label-md whitespace-nowrap transition-colors'
}

export default function SiteNavigation({ pathname, role, hasSession, onSignOut }: SiteNavigationProps) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const admin = role === 'ADMIN'
  const staff = admin || role === 'RECEPTIONIST'
  const path = pathname.toLowerCase()
  const inAdmin = admin && path.startsWith('/admin/')
  const inStaff = staff && (path === '/staff' || path.startsWith('/staff/'))

  if (path === '/') {
    return null
  }

  if (inStaff || inAdmin) {
    return (
      <aside className="relative z-20 w-full lg:w-64 bg-gradient-to-b from-[#1A2F22] via-[#223B2B] to-[#17281D] text-white border-b lg:border-b-0 lg:border-r border-white/10 p-gutter-md flex flex-col gap-gutter-md shrink-0 shadow-lg">
        <div className="flex items-center justify-between gap-3 pb-2 border-b border-white/10">
          <Link to="/" className="flex items-center gap-3 text-white no-underline">
            <span
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-[#1F160F] font-headline text-title-lg font-bold flex items-center justify-center shrink-0 select-none shadow-sm"
              aria-hidden="true"
            >
              M
            </span>
            <div>
              <span className="font-headline text-headline-md text-white block leading-tight">Nhà hàng Mộc</span>
              <span className="font-label text-label-sm text-amber-300">
                {inAdmin ? 'Quản lý hệ thống' : 'Quầy Lễ tân'}
              </span>
            </div>
          </Link>
        </div>

        <nav
          aria-label={inAdmin ? 'Điều hướng quản lý' : 'Điều hướng lễ tân'}
          className="flex lg:flex-col gap-1.5 overflow-x-auto flex-1 pb-1 lg:pb-0"
        >
          {inStaff && (
            <>
              <NavLink
                to="/staff"
                end
                className={({ isActive }) =>
                  sidebarNavLinkClass(isActive || path.startsWith('/staff/reservations/'))
                }
              >
                Danh sách đơn
              </NavLink>
              <NavLink to="/staff/menu" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                Thực đơn nội bộ
              </NavLink>
              <NavLink to="/staff/check-in" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                Check-in &amp; Báo bếp
              </NavLink>
              <NavLink to="/staff/floor-map" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                Sơ đồ bàn 30s
              </NavLink>
              {admin && (
                <NavLink
                  to="/admin/users"
                  className="px-3.5 py-2.5 rounded-xl text-emerald-200/80 hover:bg-white/10 hover:text-white font-label text-label-sm whitespace-nowrap transition-colors"
                >
                  → Giao diện Quản lý
                </NavLink>
              )}
            </>
          )}

          {inAdmin && (
            <>
              <NavLink to="/admin/users" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                Tài khoản
              </NavLink>
              <NavLink to="/admin/menu" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                Thực đơn
              </NavLink>
              <NavLink to="/admin/floor" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                Khu vực &amp; Bàn
              </NavLink>
              <NavLink
                to="/staff"
                className="px-3.5 py-2.5 rounded-xl text-emerald-200/80 hover:bg-white/10 hover:text-white font-label text-label-sm whitespace-nowrap transition-colors"
              >
                → Giao diện Lễ tân
              </NavLink>
            </>
          )}

          <div className="flex lg:flex-col gap-1.5 lg:mt-auto lg:pt-3 lg:border-t lg:border-white/10">
            <NavLink
              to="/profile"
              className="px-3.5 py-2 rounded-xl text-emerald-200/80 hover:bg-white/10 hover:text-white font-label text-label-sm whitespace-nowrap transition-colors"
            >
              Hồ sơ cá nhân
            </NavLink>
            <Link
              to="/"
              className="px-3.5 py-2 rounded-xl text-emerald-200/75 hover:bg-white/10 hover:text-white font-label text-label-sm whitespace-nowrap transition-colors"
            >
              ← Đổi vai trò
            </Link>
            <button
              type="button"
              onClick={onSignOut}
              className="px-3.5 py-2 rounded-xl text-left text-amber-200/90 hover:bg-white/10 hover:text-amber-200 font-label text-label-sm whitespace-nowrap transition-colors cursor-pointer"
            >
              Đăng xuất
            </button>
          </div>
        </nav>
      </aside>
    )
  }

  return (
    <header className="bg-[#1B2E22]/95 backdrop-blur-md text-white border-b border-white/10 px-gutter-md md:px-gutter-lg py-3.5 sticky top-0 z-30 shadow-sm">
      <div
        className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            setOpen(false)
            toggle.current?.focus()
          }
        }}
      >
        <div className="flex items-center gap-gutter-sm">
          <Link
            to="/"
            className="inline-flex items-center gap-gutter-xs text-stone-300 hover:text-amber-300 font-label text-label-md transition-colors"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              arrow_back
            </span>
            <span>3 Vai trò</span>
          </Link>
          <span className="text-white/25" aria-hidden="true">
            |
          </span>
          <Link to="/menu" className="flex items-center gap-gutter-sm text-white no-underline">
            <span
              className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-[#1F160F] font-headline text-title-lg font-bold flex items-center justify-center shrink-0 select-none shadow-sm"
              aria-hidden="true"
            >
              M
            </span>
            <span className="font-headline text-headline-md text-white">Nhà hàng Mộc</span>
          </Link>
        </div>

        <button
          type="button"
          ref={toggle}
          className="md:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-white/20 bg-white/10 text-white font-label text-label-md cursor-pointer"
          aria-expanded={open}
          aria-controls="site-navigation"
          onClick={() => setOpen(!open)}
        >
          <span className="material-symbols-outlined text-title-md" aria-hidden="true">
            {open ? 'close' : 'menu'}
          </span>
          <span>Điều hướng</span>
        </button>

        <nav
          id="site-navigation"
          aria-label="Điều hướng khách hàng"
          className={`${open ? 'flex' : 'hidden'} md:flex w-full md:w-auto flex-wrap items-center gap-x-5 gap-y-2 pt-2 md:pt-0 border-t border-white/10 md:border-t-0`}
        >
          <NavLink to="/menu" className={customerNavLinkClass}>
            Thực đơn
          </NavLink>
          <NavLink to="/chat" className={customerNavLinkClass}>Trợ lý</NavLink>
          <NavLink to="/booking" className={customerNavLinkClass}>
            Đặt bàn
          </NavLink>
          <NavLink to="/tables" className={customerNavLinkClass}>
            Khu vực &amp; bàn
          </NavLink>
          {role === 'CUSTOMER' && (
            <NavLink to="/reservations" className={customerNavLinkClass}>
              Đơn của tôi
            </NavLink>
          )}
          {staff && (
            <NavLink to="/staff" className={customerNavLinkClass}>
              Quầy lễ tân
            </NavLink>
          )}
          {admin && (
            <NavLink to="/admin/users" className={customerNavLinkClass}>
              Quản trị
            </NavLink>
          )}
          {role ? (
            <>
              <NavLink to="/profile" className={customerNavLinkClass}>
                Tài khoản
              </NavLink>
              <button
                type="button"
                onClick={onSignOut}
                className="px-3 py-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-white font-label text-label-sm transition-colors cursor-pointer"
              >
                Đăng xuất
              </button>
            </>
          ) : !hasSession ? (
            <>
              <NavLink to="/login" className={customerNavLinkClass}>
                Đăng nhập
              </NavLink>
              <NavLink
                to="/register"
                className="px-3.5 py-1.5 rounded-xl bg-amber-400/20 border border-amber-300/40 text-amber-200 hover:bg-amber-400/30 font-label text-label-md transition-colors"
              >
                Đăng ký
              </NavLink>
            </>
          ) : null}
        </nav>
      </div>
    </header>
  )
}
