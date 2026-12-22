export function AuthIntroAside({ heading, lead }: { heading: string; lead: string }) {
  return (
    <aside
      className="bg-light-surface-container-low border border-[#E2D6C3] rounded-2xl overflow-hidden flex flex-col"
      aria-label="Giới thiệu Nhà hàng Mộc"
    >
      <div className="relative h-36 bg-[#1B2E22] overflow-hidden">
        <img
          src="/images/hero_nha_hang_moc.jpg"
          alt="Không gian Nhà hàng Mộc"
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover opacity-75"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#13261B]/85 via-transparent to-transparent" />
        <span className="absolute bottom-3 left-4 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 font-label text-label-sm">
          Nhà hàng Mộc
        </span>
      </div>
      <div className="p-gutter-lg flex flex-col gap-gutter-sm">
        <h2 className="font-title text-title-md text-light-on-surface m-0">{heading}</h2>
        <p className="font-body text-body-sm text-light-on-surface-variant m-0">{lead}</p>
        <ul className="border-t border-light-outline-variant pt-gutter-sm mt-1 flex flex-col gap-1.5 text-body-sm text-light-on-surface-variant list-none pl-0 m-0">
          <li>• Đặt bàn theo khung giờ 10:00–20:00, kiểm tra chỗ trống trực tiếp.</li>
          <li>• Chọn trước món ăn với thông tin giá VND và chất dị ứng rõ ràng.</li>
          <li>• Chủ động sửa món hoặc hủy đơn trước giờ đến ít nhất 120 phút.</li>
        </ul>
      </div>
    </aside>
  )
}
