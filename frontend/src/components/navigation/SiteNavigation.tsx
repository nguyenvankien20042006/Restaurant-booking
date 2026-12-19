import { useRef, useState } from 'react'
import { Link, NavLink } from 'react-router'
import type { UserRole } from '../../types/auth'
import './SiteNavigation.css'

type SiteNavigationProps = {
  pathname: string
  role?: UserRole
  hasSession: boolean
  onSignOut: () => void
}

export default function SiteNavigation({ pathname, role, hasSession, onSignOut }: SiteNavigationProps) {
  const [open, setOpen] = useState(false)
  const toggle = useRef<HTMLButtonElement>(null)
  const admin = role === 'ADMIN'
  const staff = admin || role === 'RECEPTIONIST'
  const path = pathname.toLowerCase()
  const inAdmin = admin && path.startsWith('/admin/')
  const inStaff = staff && (path === '/staff' || path.startsWith('/staff/'))

  return (
    <header className="site-header">
      <div className="site-header-inner" onKeyDown={(event) => {
        if (event.key === 'Escape' && open) {
          setOpen(false)
          toggle.current?.focus()
        }
      }}>
        <Link className="site-brand" to="/">
          <span className="site-brand-mark" aria-hidden="true">M</span>
          <span>Nhà hàng Mộc</span>
        </Link>
        <button type="button" className="site-nav-toggle" ref={toggle}
          aria-expanded={open} aria-controls="site-navigation" onClick={() => setOpen(!open)}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
            <path d={open ? 'm6 6 12 12M18 6 6 18' : 'M4 6h16M4 12h16M4 18h16'} />
          </svg>
          Điều hướng
        </button>
        <nav id="site-navigation" aria-label="Điều hướng chính" className="site-nav" data-open={open}>
          <div className="site-nav-group">
            <NavLink to="/menu">Thực đơn</NavLink>
            <NavLink to="/booking">Đặt bàn</NavLink>
            <NavLink to="/tables">Khu vực và bàn</NavLink>
            {role === 'CUSTOMER' && <NavLink to="/reservations">Đơn của tôi</NavLink>}
          </div>
          <div className="site-nav-group">
            {staff && <NavLink to="/staff" end data-section-active={inStaff}>Quầy lễ tân</NavLink>}
            {admin && <NavLink to="/admin/users" data-section-active={inAdmin}>Quản trị</NavLink>}
            {role && <NavLink to="/profile">Hồ sơ</NavLink>}
            {role && <button type="button" className="account-button site-signout" onClick={onSignOut}>Đăng xuất</button>}
            {!hasSession && <NavLink to="/login">Đăng nhập</NavLink>}
            {!hasSession && <NavLink to="/register">Đăng ký</NavLink>}
          </div>
        </nav>
      </div>
      {inStaff && (
        <nav className="site-subnav" aria-label="Nghiệp vụ lễ tân">
          <div className="site-subnav-inner">
            <NavLink to="/staff" end data-section-active={path.startsWith('/staff/reservations/')}>Đơn đặt bàn</NavLink>
            <NavLink to="/staff/check-in">Check-in</NavLink>
            <NavLink to="/staff/floor-map">Sơ đồ bàn</NavLink>
            <NavLink to="/staff/menu">Tình trạng phục vụ</NavLink>
          </div>
        </nav>
      )}
      {inAdmin && (
        <nav className="site-subnav" aria-label="Quản trị nhà hàng">
          <div className="site-subnav-inner">
            <NavLink to="/admin/users">Tài khoản</NavLink>
            <NavLink to="/admin/menu">Thực đơn</NavLink>
            <NavLink to="/admin/floor">Khu vực và bàn</NavLink>
          </div>
        </nav>
      )}
    </header>
  )
}
