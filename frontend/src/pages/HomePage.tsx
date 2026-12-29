import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { checkConnection } from '../api/healthApi'
import ChatPanel from '../components/chat/ChatPanel'
import { RolePortalSection } from '../components/home/RolePortalSection'
import { endAuthSession } from '../stores/authSession'
import { useAuthStore } from '../stores/useAuthStore'
import type { ConnectionStatus } from '../types/api'
import { clearBookingProgress, saveBookingCart } from '../utils/bookingCart'
import { clearStoredChat } from '../utils/chat'
import { formatVnd } from '../utils/format'

const messages: Record<ConnectionStatus, string> = {
  checking: 'Đang kiểm tra kết nối máy chủ…',
  connected: 'Đã kết nối với máy chủ (PostgreSQL / MySQL & API sẵn sàng).',
  unavailable: 'Không thể kết nối với máy chủ.',
}

export default function HomePage() {
  const { user } = useAuthStore()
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

  function handleSignOut() {
    saveBookingCart([])
    clearBookingProgress()
    clearStoredChat(user ? String(user.id) : 'guest')
    endAuthSession()
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* Full-bleed Atmospheric Restaurant Hero + Header */}
      <div className="relative bg-[#1B2E22] text-white overflow-hidden">
        <img
          src="/images/hero_nha_hang_moc.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-45 scale-105"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#13261B]/90 via-[#241B14]/75 to-[#1B3A29]/85" />

        {/* Top Bar */}
        <header className="relative z-10 border-b border-white/15 bg-black/20 backdrop-blur-md px-4 md:px-gutter-lg py-gutter-md">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
            <div className="flex items-center gap-gutter-sm">
              <span
                className="w-11 h-11 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-[#1F160F] font-headline text-title-lg font-bold flex items-center justify-center shrink-0 select-none shadow-md"
                aria-hidden="true"
              >
                M
              </span>
              <div>
                <span className="font-headline text-headline-md text-white block leading-tight">
                  Nhà hàng Mộc
                </span>
                <span className="font-body text-body-sm text-amber-100/80">
                  Ẩm thực Việt đương đại · Đặt bàn &amp; Đặt trước món
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm border border-white/20 text-amber-200 font-label text-label-sm">
                Mở cửa 10:00 – 22:00
              </span>
              <Link
                to="/chat"
                className="inline-flex items-center gap-gutter-xs px-gutter-md py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white font-label text-label-lg transition"
              >
                <span className="material-symbols-outlined text-title-md text-amber-300" aria-hidden="true">
                  smart_toy
                </span>
                <span>Trợ lý Mộc</span>
              </Link>
              {user ? (
                <>
                  <Link
                    to="/profile"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/25 text-white font-label text-label-md transition"
                  >
                    <span className="material-symbols-outlined text-title-md text-emerald-300" aria-hidden="true">
                      person
                    </span>
                    <span>{user.fullName}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="px-3 py-2 rounded-lg border border-white/25 bg-black/25 hover:bg-black/40 text-stone-100 font-label text-label-sm transition cursor-pointer"
                  >
                    Đăng xuất
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 font-label text-label-md transition"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    login
                  </span>
                  <span>Đăng nhập</span>
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* Hero Content */}
        <section
          aria-labelledby="home-title"
          className="relative z-10 max-w-7xl mx-auto px-4 md:px-gutter-lg py-10 md:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 font-label text-label-sm">
              <span className="w-2 h-2 rounded-full bg-amber-400" aria-hidden="true" />
              <span>Không gian Sân vườn · Trong nhà · Phòng VIP</span>
            </div>
            <h1
              id="home-title"
              className="font-headline text-display-lg-mobile md:text-display-lg text-white text-balance drop-shadow-sm"
            >
              Trải nghiệm ẩm thực Mộc — Chọn vai trò để bắt đầu
            </h1>
            <p className="font-body text-body-lg text-stone-200 text-pretty max-w-prose">
              Đặt bàn trước theo khung giờ, xem thực đơn kèm thông tin dị ứng minh bạch, hoặc trò chuyện cùng trợ lý gợi ý món theo khẩu vị giữa Khách hàng, Lễ tân và Quản lý.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to="/booking"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#1E140B] font-label text-label-lg shadow-lg transition"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  event_seat
                </span>
                <span>Bắt đầu Đặt bàn 4 bước</span>
              </Link>
              <Link
                to="/menu"
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white font-label text-label-lg transition"
              >
                <span className="material-symbols-outlined text-title-md text-emerald-300" aria-hidden="true">
                  restaurant_menu
                </span>
                <span>Xem Thực đơn</span>
              </Link>
              <Link
                to="/tables"
                className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-black/30 hover:bg-black/45 border border-white/20 text-stone-100 font-label text-label-md transition"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  table_restaurant
                </span>
                <span>Khu vực &amp; bàn</span>
              </Link>
            </div>
          </div>

          {/* Featured Highlight Glass Card */}
          <div className="lg:col-span-5 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
              <span className="font-title text-title-md text-white">Không gian &amp; Món đặc trưng</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/25 text-emerald-200 font-label text-label-sm whitespace-nowrap shrink-0">
                Đang phục vụ
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/menu"
                className="rounded-xl overflow-hidden bg-black/25 border border-white/15 hover:border-amber-300/60 transition block"
              >
                <img
                  src="/images/com_ga_hoi_an.jpg"
                  alt="Cơm gà Hội An"
                  className="w-full h-24 object-cover"
                />
                <div className="p-2.5">
                  <div className="font-title text-body-md text-white font-semibold truncate">Cơm gà Hội An</div>
                  <div className="font-mono text-body-sm text-amber-300 tabular-nums">{formatVnd(85000)}</div>
                </div>
              </Link>
              <Link
                to="/menu"
                className="rounded-xl overflow-hidden bg-black/25 border border-white/15 hover:border-amber-300/60 transition block"
              >
                <img
                  src="/images/tra_dao_cam_sa.jpg"
                  alt="Trà đào cam sả"
                  className="w-full h-24 object-cover"
                />
                <div className="p-2.5">
                  <div className="font-title text-body-md text-white font-semibold truncate">Trà đào cam sả</div>
                  <div className="font-mono text-body-sm text-amber-300 tabular-nums">{formatVnd(35000)}</div>
                </div>
              </Link>
            </div>
            <div className="flex items-center justify-between text-body-sm text-stone-200 bg-black/25 rounded-lg px-3 py-2">
              <span>
                Khu vực sẵn sàng: <strong className="text-emerald-300">Sân vườn · Trong nhà · VIP</strong>
              </span>
              <span className="font-mono text-amber-300">120p/lượt</span>
            </div>
          </div>
        </section>
      </div>

      {/* Main Content */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 md:px-gutter-lg py-gutter-xl flex flex-col gap-gutter-xl">
        <RolePortalSection currentRole={user?.role} />

        {/* Server Status + Sample Credentials Strip */}
        <section className="bg-white/90 backdrop-blur-sm border border-[#E2D6C3] rounded-2xl p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-6 rounded-full bg-gradient-to-b from-emerald-600 to-amber-500" aria-hidden="true" />
              <h2 className="font-title text-title-md text-light-on-surface">
                Trạng thái hệ thống &amp; Dữ liệu mẫu Nhà hàng Mộc
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <p className="connection-status text-body-sm m-0" data-status={status} role="status">
                {messages[status]}
              </p>
              <button
                type="button"
                className="px-3 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container cursor-pointer disabled:opacity-50"
                onClick={retry}
                disabled={status === 'checking'}
              >
                Kiểm tra lại
              </button>
            </div>
          </div>

          <details className="group">
            <summary className="cursor-pointer select-none inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-light-outline-variant bg-light-surface-container-low text-light-on-surface font-label text-label-sm hover:bg-light-surface-container">
              <span className="material-symbols-outlined text-title-sm text-light-primary" aria-hidden="true">
                tune
              </span>
              <span>Tài khoản mẫu trải nghiệm nhanh (Khách hàng · Lễ tân · Quản lý)</span>
            </summary>
            <div className="mt-3 grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
              <div className="bg-gradient-to-br from-emerald-50 to-white border border-emerald-200/80 rounded-xl p-gutter-md">
                <span className="font-label text-label-sm text-emerald-800 block">Khách hàng (RB-001)</span>
                <span className="font-mono text-mono-sm text-emerald-950 font-semibold block mt-1">
                  khachhang@nhahangmoc.vn
                </span>
                <span className="font-mono text-body-sm text-light-on-surface-variant">Mật khẩu: Moc@123456</span>
              </div>
              <div className="bg-gradient-to-br from-amber-50 to-white border border-amber-200/80 rounded-xl p-gutter-md">
                <span className="font-label text-label-sm text-amber-900 block">Lễ tân vận hành sảnh</span>
                <span className="font-mono text-mono-sm text-amber-950 font-semibold block mt-1">
                  letan@nhahangmoc.vn
                </span>
                <span className="font-mono text-body-sm text-light-on-surface-variant">Mật khẩu: Moc@123456</span>
              </div>
              <div className="bg-gradient-to-br from-rose-50 to-white border border-rose-200/80 rounded-xl p-gutter-md">
                <span className="font-label text-label-sm text-rose-900 block">Quản lý hệ thống</span>
                <span className="font-mono text-mono-sm text-rose-950 font-semibold block mt-1">
                  admin@nhahangmoc.vn
                </span>
                <span className="font-mono text-body-sm text-light-on-surface-variant">Mật khẩu: Moc@123456</span>
              </div>
            </div>
          </details>
        </section>

        <ChatPanel key={user?.id ?? 'guest'} ownerKey={user ? String(user.id) : 'guest'} />
      </div>
    </div>
  )
}
