import { Link } from 'react-router'

type MenuHeroProps = {
  cartCount: number
}

export function MenuHero({ cartCount }: MenuHeroProps) {
  return (
    <div className="relative bg-[#1B2E22] text-white overflow-hidden rounded-2xl border border-[#D8CBB8] shadow-md">
      <img
        src="/images/hero_nha_hang_moc.jpg"
        alt=""
        aria-hidden="true"
        className="absolute inset-0 w-full h-full object-cover opacity-40"
      />
      <div className="absolute inset-0 bg-gradient-to-r from-[#13261B]/90 via-[#241B14]/75 to-[#1B3A29]/80" />
      <div className="relative z-10 px-gutter-lg py-7 flex flex-wrap items-end justify-between gap-gutter-md">
        <div>
          <span className="inline-block px-3 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 font-label text-label-sm mb-2">
            Hương vị Việt tinh tuyển
          </span>
          <h1 id="menu-title" className="font-headline text-headline-lg-mobile md:text-display-lg text-white">
            Thực đơn công khai
          </h1>
          <p className="font-body text-body-md text-stone-200 mt-1">
            Chọn món yêu thích để đặt trước khi đến quán, hoặc hỏi Trợ lý gợi ý theo khẩu vị.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <Link
            to="/#chat-title"
            className="inline-flex items-center gap-gutter-xs px-gutter-md py-2.5 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md border border-white/25 text-white font-label text-label-lg transition"
          >
            <span className="material-symbols-outlined text-title-md text-amber-300" aria-hidden="true">
              smart_toy
            </span>
            <span>Hỏi Trợ lý gợi ý món</span>
          </Link>
          <Link
            to="/booking"
            className="inline-flex items-center gap-gutter-xs px-gutter-lg py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#1E140B] font-label text-label-lg shadow-md transition"
          >
            <span className="material-symbols-outlined text-title-md" aria-hidden="true">
              event_seat
            </span>
            <span>{cartCount > 0 ? `Đặt bàn ngay (${cartCount} món)` : 'Đặt bàn ngay'}</span>
          </Link>
        </div>
      </div>
    </div>
  )
}
