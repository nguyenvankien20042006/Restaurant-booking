const SKELETON_COUNT = 8

export function MenuFieldsLoading() {
  return (
    <div className="menu-grid" aria-busy="true" aria-label="Đang tải thực đơn">
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div key={index} className="account-card menu-dish menu-dish--skeleton">
          <div className="menu-dish-media menu-skeleton-box" />
          <div className="menu-dish-body">
            <div className="menu-skeleton-line menu-skeleton-line--title" />
            <div className="menu-skeleton-line" />
            <div className="menu-skeleton-line menu-skeleton-line--short" />
          </div>
          <div className="menu-dish-footer">
            <div className="menu-skeleton-line menu-skeleton-line--badge" />
            <div className="menu-skeleton-line menu-skeleton-line--btn" />
          </div>
        </div>
      ))}
    </div>
  )
}
