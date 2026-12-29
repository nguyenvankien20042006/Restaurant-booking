import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { checkConnection } from '../api/healthApi'
import '../components/home/HomePages.css'
import { endAuthSession } from '../stores/authSession'
import { useAuthStore } from '../stores/useAuthStore'
import type { ConnectionStatus } from '../types/api'
import { clearBookingProgress, saveBookingCart } from '../utils/bookingCart'
import { clearStoredChat } from '../utils/chat'
import { formatVnd } from '../utils/format'

const messages: Record<ConnectionStatus, string> = {
  checking: 'Đang kiểm tra kết nối máy chủ…',
  connected: 'Hệ thống sẵn sàng nhận đặt bàn.',
  unavailable: 'Tạm mất kết nối với máy chủ.',
}

const FEATURED_DISHES = [
  {
    name: 'Bò lúc lắc tiêu đen',
    note: 'Món chính · Khẩu phần 2 người',
    price: 145000,
    image: '/images/bo_luc_lac_tieu_den.jpg',
  },
  {
    name: 'Bún chả Hà Nội',
    note: 'Món chính · Khẩu phần 1 người',
    price: 88000,
    image: '/images/bun_cha_ha_noi.jpg',
  },
  {
    name: 'Cơm gà Hội An',
    note: 'Món chính · Khẩu phần 1 người',
    price: 85000,
    image: '/images/com_ga_hoi_an.jpg',
  },
  {
    name: 'Trà đào cam sả',
    note: 'Thức uống · Thanh mát',
    price: 35000,
    image: '/images/tra_dao_cam_sa.jpg',
  },
] as const

const BOOKING_STEPS = [
  {
    icon: 'event_seat',
    title: 'Chọn giờ & khu vực',
    text: 'Xem ngay bàn trống theo ngày, số khách và không gian Sân vườn, Trong nhà hoặc Phòng VIP.',
  },
  {
    icon: 'restaurant_menu',
    title: 'Chọn trước món ăn',
    text: 'Lọc món chay, dị ứng minh bạch để bếp chuẩn bị sẵn món đúng ý khi bạn đến quán.',
  },
  {
    icon: 'check_circle',
    title: 'Xác nhận & chủ động đổi',
    text: 'Nhận mã đơn rõ ràng; theo dõi, sửa món hoặc tự hủy trước giờ hẹn từ 120 phút.',
  },
] as const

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

  const isStaff = user?.role === 'RECEPTIONIST' || user?.role === 'ADMIN'
  const isAdmin = user?.role === 'ADMIN'

  return (
    <div className="min-h-screen flex flex-col">
      {/* Rich Full-Bleed Dark Forest Hero + Integrated Top Bar */}
      <div className="relative bg-[#16271C] text-white overflow-hidden border-b border-white/12">
        <img
          src="/images/hero_nha_hang_moc.jpg"
          alt=""
          aria-hidden="true"
          className="absolute inset-0 w-full h-full object-cover opacity-45 moc-hero-photo"
        />
        <div className="absolute inset-0 bg-gradient-to-br from-[#112318]/92 via-[#221A14]/72 to-[#173222]/88" />

        {/* Top Bar */}
        <header className="relative z-10 border-b border-white/12 bg-black/20 backdrop-blur-md px-4 md:px-gutter-lg py-3.5">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-gutter-md">
            <Link to="/" className="flex items-center gap-gutter-sm text-white no-underline">
              <span
                className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-[#1F160F] font-headline text-title-lg font-bold flex items-center justify-center shrink-0 select-none shadow-md"
                aria-hidden="true"
              >
                M
              </span>
              <div>
                <span className="font-headline text-headline-md text-white block leading-tight">
                  Nhà hàng Mộc
                </span>
                <span className="font-body text-body-sm text-amber-100/80 hidden sm:block">
                  Ẩm thực Việt đương đại · Đặt bàn &amp; Đặt trước món
                </span>
              </div>
            </Link>

            <nav aria-label="Điều hướng chính" className="flex flex-wrap items-center gap-2 sm:gap-3">
              <span className="hidden lg:inline-flex px-3 py-1 rounded-full bg-white/12 border border-white/18 text-amber-200 font-label text-label-sm">
                Mở cửa 10:00 – 22:00
              </span>
              <Link
                to="/menu"
                className="px-3 py-2 rounded-lg text-emerald-50/90 hover:text-amber-200 hover:bg-white/10 font-label text-label-md transition-colors no-underline"
              >
                Thực đơn
              </Link>
              <Link
                to="/chat"
                className="moc-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/22 text-white font-label text-label-md no-underline"
              >
                <span className="material-symbols-outlined text-title-md text-amber-300" aria-hidden="true">
                  smart_toy
                </span>
                <span>Trợ lý Mộc</span>
              </Link>
              {user?.role === 'CUSTOMER' && (
                <Link
                  to="/reservations"
                  className="px-3 py-2 rounded-lg text-emerald-50/90 hover:text-amber-200 hover:bg-white/10 font-label text-label-md transition-colors no-underline"
                >
                  Đơn của tôi
                </Link>
              )}
              {isStaff && (
                <Link
                  to="/staff"
                  className="px-3 py-2 rounded-lg text-emerald-50/90 hover:text-amber-200 hover:bg-white/10 font-label text-label-md transition-colors no-underline"
                >
                  Quầy lễ tân
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin/users"
                  className="px-3 py-2 rounded-lg text-emerald-50/90 hover:text-amber-200 hover:bg-white/10 font-label text-label-md transition-colors no-underline"
                >
                  Quản trị
                </Link>
              )}
              {user ? (
                <>
                  <Link
                    to="/profile"
                    className="moc-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/15 hover:bg-white/25 border border-white/22 text-white font-label text-label-md no-underline"
                  >
                    <span className="material-symbols-outlined text-title-md text-emerald-300" aria-hidden="true">
                      person
                    </span>
                    <span>{user.fullName}</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="moc-btn-press px-3 py-2 rounded-lg border border-white/22 bg-black/25 hover:bg-black/40 text-stone-100 font-label text-label-sm cursor-pointer"
                  >
                    Đăng xuất
                  </button>
                </>
              ) : (
                <Link
                  to="/login"
                  className="moc-btn-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400/22 hover:bg-amber-400/32 border border-amber-300/45 text-amber-200 font-label text-label-md no-underline"
                >
                  <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                    login
                  </span>
                  <span>Đăng nhập</span>
                </Link>
              )}
            </nav>
          </div>
        </header>

        {/* Hero Content */}
        <section
          aria-labelledby="home-title"
          className="relative z-10 max-w-7xl mx-auto px-4 md:px-gutter-lg py-10 md:py-14 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
        >
          <div className="lg:col-span-7 flex flex-col gap-5 moc-home-reveal">
            <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-amber-400/18 border border-amber-300/38 text-amber-200 font-label text-label-sm">
              <span className="w-2 h-2 rounded-full bg-amber-400" aria-hidden="true" />
              <span>Không gian Sân vườn · Trong nhà · Phòng VIP</span>
            </div>

            <h1
              id="home-title"
              className="font-headline text-display-lg-mobile md:text-[52px] md:leading-[1.08] tracking-[-0.02em] text-white text-balance m-0"
            >
              Ẩm thực Việt mộc mạc, đặt bàn &amp; chọn món trước.
            </h1>

            <p className="font-body text-body-lg text-stone-200/95 text-pretty max-w-[54ch] m-0">
              Đặt bàn trước theo khung giờ, xem thực đơn kèm thông tin dị ứng minh bạch và chọn sẵn món yêu thích để khi bạn tới nơi, bàn đã sẵn sàng.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/booking"
                className="moc-btn-press min-h-[48px] inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#1E140B] font-label text-label-lg shadow-lg no-underline"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  event_seat
                </span>
                <span>Đặt bàn ngay</span>
                <span className="material-symbols-outlined text-title-sm moc-arrow-shift" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
              <Link
                to="/menu"
                className="moc-btn-press min-h-[48px] inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white font-label text-label-lg no-underline"
              >
                <span className="material-symbols-outlined text-title-md text-emerald-300" aria-hidden="true">
                  restaurant_menu
                </span>
                <span>Xem Thực đơn</span>
              </Link>
              <Link
                to="/tables"
                className="moc-btn-press min-h-[48px] inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-black/30 hover:bg-black/45 border border-white/20 text-stone-100 font-label text-label-md no-underline"
              >
                <span className="material-symbols-outlined text-title-md" aria-hidden="true">
                  table_restaurant
                </span>
                <span>Khu vực &amp; bàn</span>
              </Link>
            </div>
          </div>

          {/* Featured Glass Card */}
          <div className="lg:col-span-5 moc-home-reveal moc-home-delay-1 bg-white/10 backdrop-blur-md border border-white/20 rounded-2xl p-5 flex flex-col gap-4 shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
              <span className="font-title text-title-md text-white">Không gian &amp; Món đặc trưng</span>
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-400/25 text-emerald-200 font-label text-label-sm whitespace-nowrap shrink-0">
                Đang phục vụ
              </span>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Link
                to="/menu"
                className="moc-dish-card rounded-xl overflow-hidden bg-black/25 border border-white/15 hover:border-amber-300/60 block no-underline"
              >
                <div className="overflow-hidden">
                  <img
                    src="/images/com_ga_hoi_an.jpg"
                    alt="Cơm gà Hội An"
                    className="w-full h-24 object-cover"
                  />
                </div>
                <div className="p-2.5">
                  <div className="font-title text-body-md text-white font-semibold truncate">Cơm gà Hội An</div>
                  <div className="font-mono text-body-sm text-amber-300 tabular-nums">{formatVnd(85000)}</div>
                </div>
              </Link>
              <Link
                to="/menu"
                className="moc-dish-card rounded-xl overflow-hidden bg-black/25 border border-white/15 hover:border-amber-300/60 block no-underline"
              >
                <div className="overflow-hidden">
                  <img
                    src="/images/tra_dao_cam_sa.jpg"
                    alt="Trà đào cam sả"
                    className="w-full h-24 object-cover"
                  />
                </div>
                <div className="p-2.5">
                  <div className="font-title text-body-md text-white font-semibold truncate">Trà đào cam sả</div>
                  <div className="font-mono text-body-sm text-amber-300 tabular-nums">{formatVnd(35000)}</div>
                </div>
              </Link>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-body-sm text-stone-200 bg-black/25 rounded-lg px-3 py-2">
              <span>
                Khu vực: <strong className="text-emerald-300">Sân vườn · Trong nhà · VIP</strong>
              </span>
              <span className="font-mono text-amber-300">120 phút/lượt</span>
            </div>
          </div>
        </section>
      </div>

      {/* Lower Content directly over global blurred background */}
      <div className="relative z-10 flex-1">
        <div className="max-w-7xl mx-auto px-4 md:px-gutter-lg py-10 md:py-12 flex flex-col gap-10 md:gap-12">
          {/* Featured Dishes */}
          <section aria-labelledby="featured-title" className="flex flex-col gap-5">
            <div className="flex flex-wrap items-end justify-between gap-3 moc-home-reveal moc-home-delay-1">
              <div>
                <h2 id="featured-title" className="font-headline text-headline-lg-mobile md:text-headline-lg text-[#17281D] m-0">
                  Món đặc trưng tại Mộc
                </h2>
                <p className="font-body text-body-md text-[#57483D] m-0 mt-1">
                  Hương vị quen thuộc được chăm chút từ nguyên liệu tươi mỗi ngày.
                </p>
              </div>
              <Link
                to="/menu"
                className="moc-btn-press inline-flex items-center gap-1.5 font-label text-label-lg text-[#2F523B] hover:text-[#17281D] no-underline"
              >
                <span>Xem toàn bộ thực đơn</span>
                <span className="material-symbols-outlined text-title-sm moc-arrow-shift" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {FEATURED_DISHES.map((dish, index) => (
                <Link
                  key={dish.name}
                  to="/menu"
                  className={`moc-dish-card moc-home-reveal moc-home-delay-${index + 1} rounded-2xl overflow-hidden bg-white shadow-sm no-underline flex flex-col`}
                >
                  <div className="aspect-[4/3] overflow-hidden bg-light-surface-container-low">
                    <img
                      src={dish.image}
                      alt={dish.name}
                      loading="lazy"
                      decoding="async"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-4 flex flex-col gap-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-title text-title-md text-[#2C2018] m-0 truncate">
                        {dish.name}
                      </h3>
                      <span className="font-mono text-mono-md text-[#2F523B] font-semibold tabular-nums whitespace-nowrap">
                        {formatVnd(dish.price)}
                      </span>
                    </div>
                    <p className="font-body text-body-sm text-[#57483D] m-0">{dish.note}</p>
                  </div>
                </Link>
              ))}
            </div>
          </section>

          {/* Simple 3-Step Experience */}
          <section
            aria-labelledby="steps-title"
            className="moc-home-reveal moc-home-delay-2 bg-[#FFFBF4]/90 backdrop-blur-md rounded-2xl p-6 md:p-8 shadow-sm flex flex-col gap-6"
          >
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="steps-title" className="font-headline text-headline-md md:text-headline-lg text-[#17281D] m-0">
                  Đặt bàn nhẹ nhàng trong ba bước
                </h2>
                <p className="font-body text-body-md text-[#57483D] m-0 mt-1">
                  Minh bạch giá món, tình trạng bàn và thời hạn chỉnh sửa ngay từ đầu.
                </p>
              </div>
              <Link
                to="/tables"
                className="moc-btn-press inline-flex items-center gap-1.5 font-label text-label-md text-[#2F523B] hover:text-[#17281D] no-underline"
              >
                <span>Xem khu vực &amp; bàn</span>
                <span className="material-symbols-outlined text-title-sm moc-arrow-shift" aria-hidden="true">
                  arrow_forward
                </span>
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {BOOKING_STEPS.map((step) => (
                <div key={step.title} className="flex items-start gap-3.5">
                  <span
                    className="w-11 h-11 rounded-2xl bg-[#D7EAD9] text-[#143723] flex items-center justify-center shrink-0"
                    aria-hidden="true"
                  >
                    <span className="material-symbols-outlined text-title-lg">{step.icon}</span>
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-title text-title-md text-[#17281D] m-0">{step.title}</h3>
                    <p className="font-body text-body-md text-[#57483D] m-0 mt-1 text-pretty">
                      {step.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Balanced Multi-Column Dark Forest Footer */}
      <footer className="relative z-10 bg-[#16271C] text-emerald-50/85 border-t border-white/10 px-4 md:px-gutter-lg pt-12 pb-6">
        <div className="max-w-7xl mx-auto flex flex-col gap-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
            {/* Brand + Status */}
            <div className="lg:col-span-4 flex flex-col gap-4">
              <Link to="/" className="flex items-center gap-3 text-white no-underline self-start">
                <span
                  className="w-10 h-10 rounded-xl bg-gradient-to-br from-amber-400 to-orange-500 text-[#1F160F] font-headline text-title-lg font-bold flex items-center justify-center shrink-0 select-none shadow-md"
                  aria-hidden="true"
                >
                  M
                </span>
                <div>
                  <span className="font-headline text-headline-md text-white block leading-tight">
                    Nhà hàng Mộc
                  </span>
                  <span className="font-body text-body-sm text-amber-200/80 block">
                    Ẩm thực Việt đương đại
                  </span>
                </div>
              </Link>
              <p className="font-body text-body-sm text-emerald-100/70 m-0 max-w-[34ch] leading-relaxed">
                Không gian Sân vườn, Trong nhà và Phòng VIP ấm cúng — đặt bàn trước theo khung giờ, chọn món minh bạch.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1 text-body-sm">
                <p className="connection-status m-0 text-emerald-100/90" data-status={status} role="status">
                  {messages[status]}
                </p>
                <button
                  type="button"
                  className="moc-btn-press px-2.5 py-1 rounded-lg border border-white/18 bg-white/8 hover:bg-white/16 text-emerald-50 font-label text-label-sm cursor-pointer disabled:opacity-50"
                  onClick={retry}
                  disabled={status === 'checking'}
                >
                  Kiểm tra lại
                </button>
              </div>
            </div>

            {/* Quick Links */}
            <div className="lg:col-span-2 flex flex-col gap-3">
              <h2 className="font-label text-label-md text-amber-200 m-0">Khám phá</h2>
              <ul className="list-none m-0 p-0 flex flex-col gap-2 text-body-sm">
                <li>
                  <Link to="/menu" className="text-emerald-50/80 hover:text-amber-200 transition-colors no-underline">
                    Thực đơn
                  </Link>
                </li>
                <li>
                  <Link to="/booking" className="text-emerald-50/80 hover:text-amber-200 transition-colors no-underline">
                    Đặt bàn ngay
                  </Link>
                </li>
                <li>
                  <Link to="/tables" className="text-emerald-50/80 hover:text-amber-200 transition-colors no-underline">
                    Khu vực &amp; bàn
                  </Link>
                </li>
                <li>
                  <Link to="/chat" className="text-emerald-50/80 hover:text-amber-200 transition-colors no-underline">
                    Trợ lý Mộc
                  </Link>
                </li>
              </ul>
            </div>

            {/* Contact Info */}
            <div className="lg:col-span-3 flex flex-col gap-3">
              <h2 className="font-label text-label-md text-amber-200 m-0">Liên hệ</h2>
              <ul className="list-none m-0 p-0 flex flex-col gap-2.5 text-body-sm text-emerald-50/80">
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-title-md text-amber-300 shrink-0" aria-hidden="true">
                    person
                  </span>
                  <span className="text-white font-medium">Nguyễn Văn Kiên</span>
                </li>
                <li className="flex items-center gap-2">
                  <span className="material-symbols-outlined text-title-md text-amber-300 shrink-0" aria-hidden="true">
                    call
                  </span>
                  <a href="tel:0346746521" className="font-mono text-emerald-50/90 hover:text-amber-200 transition-colors no-underline tabular-nums">
                    0346746521
                  </a>
                </li>
                <li className="flex items-center gap-2 min-w-0">
                  <span className="material-symbols-outlined text-title-md text-amber-300 shrink-0" aria-hidden="true">
                    mail
                  </span>
                  <a
                    href="mailto:Vankien.200406@gmail.com"
                    className="font-mono text-emerald-50/90 hover:text-amber-200 transition-colors no-underline truncate"
                  >
                    Vankien.200406@gmail.com
                  </a>
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-title-md text-amber-300 shrink-0 mt-px" aria-hidden="true">
                    location_on
                  </span>
                  <span>28 phố Nhà Chung, Hàng Trống, Hoàn Kiếm, Hà Nội</span>
                </li>
              </ul>
            </div>

            {/* Opening Hours & Amenities */}
            <div className="lg:col-span-3 flex flex-col gap-3">
              <h2 className="font-label text-label-md text-amber-200 m-0">Giờ mở cửa &amp; Tiện ích</h2>
              <ul className="list-none m-0 p-0 flex flex-col gap-2.5 text-body-sm text-emerald-50/80">
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-title-md text-emerald-300 shrink-0 mt-px" aria-hidden="true">
                    schedule
                  </span>
                  <span>
                    <strong className="text-white font-medium">Thứ 2 – Chủ nhật:</strong> 10:00 – 22:00
                    <span className="block text-emerald-100/65 text-label-sm mt-0.5">
                      Nhận đặt bàn 10:00 – 20:00 · 120 phút/lượt
                    </span>
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="material-symbols-outlined text-title-md text-emerald-300 shrink-0 mt-px" aria-hidden="true">
                    local_parking
                  </span>
                  <span>Gửi xe máy miễn phí trước quán · Có ghế ăn cho bé</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-label-sm text-emerald-100/60">
            <span>© 2026 Nhà hàng Mộc · Phụ trách: Nguyễn Văn Kiên.</span>
            <div className="flex items-center gap-4">
              {user ? (
                <Link to="/profile" className="text-emerald-100/75 hover:text-amber-200 transition-colors no-underline">
                  Hồ sơ cá nhân
                </Link>
              ) : (
                <>
                  <Link to="/login" className="text-emerald-100/75 hover:text-amber-200 transition-colors no-underline">
                    Đăng nhập
                  </Link>
                  <Link to="/register" className="text-emerald-100/75 hover:text-amber-200 transition-colors no-underline">
                    Đăng ký
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
