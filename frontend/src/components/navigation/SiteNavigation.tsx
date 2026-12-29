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
    ? 'inline-flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl bg-amber-400/14 border border-amber-300/35 text-amber-200 font-label text-label-md whitespace-nowrap transition-colors'
    : 'inline-flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl border border-transparent text-emerald-50/80 hover:bg-white/8 hover:text-white font-label text-label-md whitespace-nowrap transition-colors'
}

export function RoleSidebar({ pathname, role }: { pathname: string; role?: UserRole }) {
  const admin = role === 'ADMIN'
  const staff = admin || role === 'RECEPTIONIST'
  const path = pathname.toLowerCase()
  const inAdmin = admin && path.startsWith('/admin/')
  const inStaff = staff && (path === '/staff' || path.startsWith('/staff/'))

  if (!inStaff && !inAdmin) return null

  return (
    <aside className="relative z-20 w-full lg:w-64 bg-[#17281D] text-white border-b lg:border-b-0 lg:border-r border-white/10 p-3 lg:px-4 lg:py-5 shrink-0 lg:self-stretch">
      <div className="lg:sticky lg:top-[5.25rem] flex flex-col gap-3">
        <div className="hidden lg:flex items-center gap-2.5 px-3 pb-3 border-b border-white/10">
          <span
            className="w-8 h-8 rounded-lg bg-white/8 border border-white/12 text-amber-300 flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <span className="material-symbols-outlined text-title-md">
              {inAdmin ? 'admin_panel_settings' : 'room_service'}
            </span>
          </span>
          <div className="min-w-0">
            <span className="font-label text-label-lg text-white block leading-tight">
              {inAdmin ? 'Quản lý hệ thống' : 'Quầy Lễ tân'}
            </span>
            <span className="font-body text-body-sm text-emerald-100/65 block truncate">
              {inAdmin ? 'Tài khoản, thực đơn & bàn' : 'Đơn hàng, check-in & sơ đồ'}
            </span>
          </div>
        </div>

        <nav
          aria-label={inAdmin ? 'Điều hướng quản lý' : 'Điều hướng lễ tân'}
          className="flex lg:flex-col gap-1 overflow-x-auto pb-0.5 lg:pb-0"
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
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">receipt_long</span>
                <span>Danh sách đơn</span>
              </NavLink>
              <NavLink to="/staff/menu" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">restaurant_menu</span>
                <span>Thực đơn nội bộ</span>
              </NavLink>
              <NavLink to="/staff/check-in" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">qr_code_scanner</span>
                <span>Check-in &amp; Báo bếp</span>
              </NavLink>
              <NavLink to="/staff/floor-map" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">map</span>
                <span>Sơ đồ bàn 30s</span>
              </NavLink>
              {admin && (
                <>
                  <div className="hidden lg:block my-2 border-t border-white/10" aria-hidden="true" />
                  <NavLink
                    to="/admin/users"
                    className="inline-flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl border border-white/12 bg-white/5 text-emerald-100/85 hover:bg-white/10 hover:text-white font-label text-label-sm whitespace-nowrap transition-colors"
                  >
                    <span className="material-symbols-outlined text-title-sm text-amber-300 shrink-0" aria-hidden="true">swap_horiz</span>
                    <span>Giao diện Quản lý</span>
                  </NavLink>
                </>
              )}
            </>
          )}

          {inAdmin && (
            <>
              <NavLink to="/admin/users" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">group</span>
                <span>Tài khoản</span>
              </NavLink>
              <NavLink to="/admin/menu" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">restaurant_menu</span>
                <span>Thực đơn</span>
              </NavLink>
              <NavLink to="/admin/floor" className={({ isActive }) => sidebarNavLinkClass(isActive)}>
                <span className="material-symbols-outlined text-title-md shrink-0" aria-hidden="true">table_restaurant</span>
                <span>Khu vực &amp; Bàn</span>
              </NavLink>
              <div className="hidden lg:block my-2 border-t border-white/10" aria-hidden="true" />
              <NavLink
                to="/staff"
                className="inline-flex items-center gap-2.5 px-3 py-2.5 min-h-[44px] rounded-xl border border-white/12 bg-white/5 text-emerald-100/85 hover:bg-white/10 hover:text-white font-label text-label-sm whitespace-nowrap transition-colors"
              >
                <span className="material-symbols-outlined text-title-sm text-amber-300 shrink-0" aria-hidden="true">swap_horiz</span>
                <span>Giao diện Lễ tân</span>
              </NavLink>
            </>
          )}
        </nav>
      </div>
    </aside>
  )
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

  return (
    <header className="bg-[#17281D]/96 backdrop-blur-md text-white border-b border-white/10 px-gutter-md lg:px-gutter-lg py-3 sticky top-0 z-30">
      <div
        className={`${inStaff || inAdmin ? 'w-full' : 'max-w-7xl mx-auto'} flex flex-wrap items-center justify-between gap-gutter-md`}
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
            <NavLink to="/staff" className={({ isActive }) => customerNavLinkClass({ isActive: isActive || inStaff })}>
              Quầy lễ tân
            </NavLink>
          )}
          {admin && (
            <NavLink to="/admin/users" className={({ isActive }) => customerNavLinkClass({ isActive: isActive || inAdmin })}>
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
