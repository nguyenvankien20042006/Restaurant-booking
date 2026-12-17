import { Link } from 'react-router'

type MenuHeroProps = {
  cartCount: number
}

export function MenuHero({ cartCount }: MenuHeroProps) {
  return (
    <header className="menu-hero">
      <div className="menu-hero-copy">
        <span className="menu-hero-eyebrow">Hương vị Việt tinh tuyển</span>
        <h1 id="menu-title">Thực đơn công khai</h1>
        <p>Chọn món yêu thích để đặt trước khi đến quán, hoặc hỏi Trợ lý gợi ý theo khẩu vị.</p>
      </div>
      <div className="menu-hero-actions">
        <Link className="menu-hero-btn menu-hero-btn--ghost" to="/">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            <path d="M8 10h.01" />
            <path d="M12 10h.01" />
            <path d="M16 10h.01" />
          </svg>
          <span>Hỏi Trợ lý gợi ý món</span>
        </Link>
        <Link className="menu-hero-btn menu-hero-btn--amber" to="/booking">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <path d="M16 2v4" />
            <path d="M8 2v4" />
            <path d="M3 10h18" />
          </svg>
          <span>{cartCount > 0 ? `Đặt bàn ngay (${cartCount} món)` : 'Đặt bàn ngay'}</span>
        </Link>
      </div>
    </header>
  )
}
