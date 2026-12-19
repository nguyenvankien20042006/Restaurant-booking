import { useState } from 'react'

export function AuthIntroAside({ heading, lead }: { heading: string; lead: string }) {
  const [imageFailed, setImageFailed] = useState(false)

  return (
    <aside className="auth-aside" aria-label="Giới thiệu Nhà hàng Mộc">
      <div className="auth-aside-media">
        {!imageFailed ? (
          <img
            src="/images/moc-hero-space.jpg"
            alt="Không gian Nhà hàng Mộc"
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        ) : null}
      </div>
      <div className="auth-aside-body">
        <h2>{heading}</h2>
        <p>{lead}</p>
        <ul className="auth-aside-list">
          <li>Đặt bàn theo khung giờ 10:00–20:00, kiểm tra chỗ trống trực tiếp.</li>
          <li>Chọn trước món ăn với thông tin giá VND và chất dị ứng rõ ràng.</li>
          <li>Chủ động sửa món hoặc hủy đơn trước giờ đến ít nhất 120 phút.</li>
        </ul>
      </div>
    </aside>
  )
}
