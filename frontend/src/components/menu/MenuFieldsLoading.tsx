const SKELETON_COUNT = 8

export function MenuFieldsLoading() {
  return (
    <div
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch"
      aria-busy="true"
      aria-label="Đang tải thực đơn"
    >
      {Array.from({ length: SKELETON_COUNT }, (_, index) => (
        <div
          key={index}
          className="bg-light-surface-container-lowest border border-[#E2D6C3] rounded-2xl overflow-hidden flex flex-col justify-between h-full animate-pulse"
        >
          <div>
            <div className="aspect-[4/3] bg-light-surface-container-high" />
            <div className="p-gutter-md flex flex-col gap-2">
              <div className="h-4 w-3/4 rounded bg-light-surface-container-high" />
              <div className="h-3 w-full rounded bg-light-surface-container" />
              <div className="h-3 w-2/3 rounded bg-light-surface-container" />
            </div>
          </div>
          <div className="p-gutter-md pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between">
            <div className="h-3 w-16 rounded bg-light-surface-container" />
            <div className="h-8 w-24 rounded-lg bg-light-surface-container-high" />
          </div>
        </div>
      ))}
    </div>
  )
}
