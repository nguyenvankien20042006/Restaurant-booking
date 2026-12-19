import { useState } from 'react'
import type { MenuItem } from '../../types/api'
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

  return (
    <article className={`account-card menu-dish${selectable ? '' : ' menu-dish--unavailable'}`}>
      <div className={`menu-dish-media${item.imageUrl ? '' : ' menu-dish-media--compact'}`}>
        {item.imageUrl && !imageFailed ? (
          <img
            src={item.imageUrl}
            alt={item.nameVi}
            loading="lazy"
            decoding="async"
            onError={() => setImageFailed(true)}
          />
        ) : (
          <div className="menu-dish-placeholder" aria-hidden="true">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 17h18" />
              <path d="M5 17a7 7 0 0 1 14 0" />
              <path d="M12 7V5" />
              <path d="M10 5h4" />
            </svg>
          </div>
        )}

        {item.vegetarian && (
          <span className="menu-pill menu-pill--veg">Món chay</span>
        )}
        {!selectable && (
          <span className="menu-pill menu-pill--soldout">
            {item.availability === 'SOLD_OUT' ? availabilityLabels.SOLD_OUT : 'Tạm ngưng'}
          </span>
        )}
      </div>

      <div className="menu-dish-body">
        <div className="menu-dish-head">
          <h3>{item.nameVi}</h3>
          <strong className="menu-dish-price">{formatVnd(item.priceExact ?? item.price)}</strong>
        </div>

        {subtitle && <p className="menu-dish-desc">{subtitle}</p>}
        {allergenNote && <p className="menu-dish-allergen">{allergenNote}</p>}
      </div>

      <div className="menu-dish-footer">
        <span className="menu-dish-category">{categoryName ?? 'Món ăn'}</span>
        {selectable ? (
          <button
            type="button"
            className={`menu-add-btn${selected ? ' menu-add-btn--selected' : ''}`}
            aria-pressed={selected}
            onClick={() => onToggleSelect(item)}
          >
            {selected ? (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20 6 9 17l-5-5" />
                </svg>
                <span>Đã chọn</span>
              </>
            ) : (
              <span>+ Thêm món</span>
            )}
          </button>
        ) : (
          <button type="button" className="menu-add-btn menu-add-btn--disabled" disabled>
            {item.availability === 'SOLD_OUT' ? availabilityLabels.SOLD_OUT : 'Không khả dụng'}
          </button>
        )}
      </div>
    </article>
  )
}
