import { useState } from 'react'
import type { MenuItem } from '../../types/api'
import { resolveDishImageUrl } from '../../utils/dishImages'
import { formatVnd } from '../../utils/format'
import {
  availabilityLabels,
  canSelectMenuItem,
  describeAllergens,
  describeMenuDish,
} from '../../utils/menu'

type MenuDishCardProps = {
  item: MenuItem
  categoryName?: string
  selected: boolean
  onToggleSelect: (item: MenuItem) => void
}

export function MenuDishCard({ item, categoryName, selected, onToggleSelect }: MenuDishCardProps) {
  const [imageFailed, setImageFailed] = useState(false)
  const selectable = canSelectMenuItem(item)
  const subtitle = describeMenuDish(item)
  const allergenNote = describeAllergens(item)
  const resolvedImage = resolveDishImageUrl(item.nameVi, item.imageUrl)

  return (
    <article className="bg-light-surface-container-lowest border border-[#E2D6C3] rounded-2xl overflow-hidden flex flex-col justify-between h-full shadow-sm hover:shadow-md transition-shadow">
      <div>
        <div className="relative aspect-[4/3] overflow-hidden bg-light-surface-container-low">
          {resolvedImage && !imageFailed ? (
            <img
              src={resolvedImage}
              alt={item.nameVi}
              loading="lazy"
              decoding="async"
              onError={() => setImageFailed(true)}
              className={`w-full h-full object-cover ${selectable ? '' : 'opacity-60'}`}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-light-on-surface-variant" aria-hidden="true">
              <span className="material-symbols-outlined text-display-lg">restaurant</span>
            </div>
          )}

          {item.vegetarian && (
            <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-md shadow-sm">
              Món chay
            </span>
          )}
          {!selectable && (
            <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-light-error text-light-on-error font-label text-label-md shadow-sm">
              {item.availability === 'SOLD_OUT' ? availabilityLabels.SOLD_OUT : 'Tạm ngưng'}
            </span>
          )}
        </div>

        <div className="p-gutter-md flex flex-col gap-1.5">
          <div className="flex items-baseline justify-between gap-2">
            <h3 className="font-title text-title-md text-light-on-surface m-0">{item.nameVi}</h3>
            <strong className="font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
              {formatVnd(item.priceExact ?? item.price)}
            </strong>
          </div>

          {subtitle && (
            <p className="font-body text-body-sm text-light-on-surface-variant m-0">{subtitle}</p>
          )}
          {allergenNote && (
            <span className="font-label text-label-sm text-light-secondary">{allergenNote}</span>
          )}
        </div>
      </div>

      <footer className="p-gutter-md pt-gutter-sm border-t border-light-outline-variant flex items-center justify-between gap-2">
        <span className="font-label text-label-sm text-light-on-surface-variant">
          {categoryName ?? 'Món ăn'}
        </span>
        {selectable ? (
          <button
            type="button"
            className={`min-h-[44px] px-3.5 py-2 rounded-xl font-label text-label-md transition cursor-pointer inline-flex items-center gap-1 ${
              selected
                ? 'bg-success-container text-on-success-container border border-success'
                : 'bg-light-primary text-light-on-primary hover:opacity-95'
            }`}
            aria-pressed={selected}
            onClick={() => onToggleSelect(item)}
          >
            {selected ? (
              <>
                <span className="material-symbols-outlined text-title-sm" aria-hidden="true">
                  check
                </span>
                <span>Đã chọn</span>
              </>
            ) : (
              <span>+ Thêm món</span>
            )}
          </button>
        ) : (
          <button
            type="button"
            className="px-3 py-1.5 rounded-lg bg-light-surface-container-high text-light-on-surface-variant font-label text-label-md opacity-60 cursor-not-allowed"
            disabled
          >
            {item.availability === 'SOLD_OUT' ? availabilityLabels.SOLD_OUT : 'Không khả dụng'}
          </button>
        )}
      </footer>
    </article>
  )
}
