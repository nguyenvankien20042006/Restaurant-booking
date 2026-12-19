import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { MenuFilters } from '../../api/menuApi'
import type { MenuAllergen, MenuCategory } from '../../types/api'
import {
  allergenLabels,
  applyPricePreset,
  detectPricePreset,
  priceRangePresets,
  type PriceRangePreset,
} from '../../utils/menu'

type MenuFilterBarProps = {
  categories: MenuCategory[]
  filters: MenuFilters
  onApply: (next: MenuFilters) => void
  onReset: () => void
}

const allergenEntries = Object.entries(allergenLabels) as Array<[MenuAllergen, string]>

export function MenuFilterBar({ categories, filters, onApply, onReset }: MenuFilterBarProps) {
  const [keyword, setKeyword] = useState(filters.keyword ?? '')
  const [customPriceOpen, setCustomPriceOpen] = useState(false)
  const [minDraft, setMinDraft] = useState(filters.minPrice ?? '')
  const [maxDraft, setMaxDraft] = useState(filters.maxPrice ?? '')
  const [allergenOpen, setAllergenOpen] = useState(false)
  const popoverRef = useRef<HTMLDivElement>(null)
  const allergenTrigger = useRef<HTMLButtonElement>(null)
  const searchId = useId()
  const categoryId = useId()
  const priceId = useId()
  const allergenPanelId = useId()
  const allergenLabelId = useId()
  const allergenSummaryId = useId()

  useEffect(() => {
    if (!allergenOpen) return
    const handlePointer = (event: PointerEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setAllergenOpen(false)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && popoverRef.current?.contains(document.activeElement)) {
        setAllergenOpen(false)
        allergenTrigger.current?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [allergenOpen])

  const detectedPreset = customPriceOpen ? 'custom' : detectPricePreset(filters.minPrice, filters.maxPrice)
  const excluded = filters.excludeAllergens ?? []
  const hasActiveFilters = Boolean(
    filters.keyword?.trim()
    || filters.categoryId
    || filters.minPrice
    || filters.maxPrice
    || filters.vegetarian
    || excluded.length > 0,
  )

  function submitSearch(event: FormEvent) {
    event.preventDefault()
    const trimmed = keyword.trim()
    onApply({
      ...filters,
      keyword: trimmed || undefined,
      minPrice: customPriceOpen ? (minDraft.trim() || undefined) : filters.minPrice,
      maxPrice: customPriceOpen ? (maxDraft.trim() || undefined) : filters.maxPrice,
    })
  }

  function handleCategoryChange(value: string) {
    onApply({ ...filters, keyword: keyword.trim() || undefined, categoryId: value || undefined })
  }

  function handlePriceChange(preset: PriceRangePreset) {
    if (preset === 'custom') {
      setCustomPriceOpen(true)
      return
    }
    setCustomPriceOpen(false)
    const next = applyPricePreset({ ...filters, keyword: keyword.trim() || undefined }, preset)
    onApply(next)
  }

  function toggleAllergen(code: MenuAllergen) {
    const nextExcluded = excluded.includes(code)
      ? excluded.filter((item) => item !== code)
      : [...excluded, code]
    onApply({
      ...filters,
      keyword: keyword.trim() || undefined,
      excludeAllergens: nextExcluded.length ? nextExcluded : undefined,
    })
  }

  function handleVegetarianChange(checked: boolean) {
    onApply({
      ...filters,
      keyword: keyword.trim() || undefined,
      vegetarian: checked ? true : undefined,
    })
  }

  function handleReset() {
    setKeyword('')
    setMinDraft('')
    setMaxDraft('')
    setCustomPriceOpen(false)
    setAllergenOpen(false)
    onReset()
  }

  const allergenSummary = excluded.length === 0
    ? 'Không loại trừ'
    : `Loại trừ ${excluded.length} chất`

  return (
    <form className="account-card menu-filter-card" onSubmit={submitSearch}>
      <div className="menu-search-block">
        <label htmlFor={searchId}>Tìm theo tên món</label>
        <div className="menu-search-input-wrap">
          <div className="menu-search-field">
            <svg className="menu-search-icon" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              id={searchId}
              type="search"
              value={keyword}
              onChange={(event) => setKeyword(event.target.value)}
              placeholder="Cơm gà, Trà đào, Phở..."
            />
          </div>
          <button type="submit" className="account-button account-button--primary menu-search-submit">Tìm</button>
        </div>
      </div>

      <div className="menu-filter-row">
        <div className="account-field">
          <label htmlFor={categoryId}>Danh mục</label>
          <select
            id={categoryId}
            value={filters.categoryId ?? ''}
            onChange={(event) => handleCategoryChange(event.target.value)}
          >
            <option value="">Tất cả</option>
            {categories.map((category) => (
              <option key={category.id} value={String(category.id)}>{category.name}</option>
            ))}
          </select>
        </div>

        <div className="account-field">
          <label htmlFor={priceId}>Khoảng giá</label>
          <select
            id={priceId}
            value={detectedPreset}
            onChange={(event) => handlePriceChange(event.target.value as PriceRangePreset)}
          >
            {priceRangePresets.map((preset) => (
              <option key={preset.value} value={preset.value}>{preset.label}</option>
            ))}
            <option value="custom">Nhập khoảng tùy chỉnh...</option>
          </select>
        </div>

        <div className="account-field menu-allergen-picker" ref={popoverRef}>
          <span className="menu-filter-label" id={allergenLabelId}>Loại trừ chất dị ứng</span>
          <button
            type="button"
            className="menu-popover-trigger"
            ref={allergenTrigger}
            aria-labelledby={`${allergenLabelId} ${allergenSummaryId}`}
            aria-expanded={allergenOpen}
            aria-controls={allergenOpen ? allergenPanelId : undefined}
            onClick={() => setAllergenOpen((open) => !open)}
          >
            <span id={allergenSummaryId}>{allergenSummary}</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="m6 9 6 6 6-6" />
            </svg>
          </button>

          {allergenOpen && (
            <div id={allergenPanelId} className="menu-allergen-popover" role="region" aria-label="Chọn chất dị ứng cần loại trừ">
              <p className="menu-allergen-hint">Khi chọn loại trừ, kết quả chỉ gồm món đã khai báo dị ứng.</p>
              <div className="menu-checks">
                {allergenEntries.map(([code, label]) => (
                  <label key={code}>
                    <input
                      type="checkbox"
                      checked={excluded.includes(code)}
                      onChange={() => toggleAllergen(code)}
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <div className="menu-popover-actions">
                {excluded.length > 0 && (
                  <button
                    type="button"
                    className="menu-text-action"
                    onClick={() => onApply({ ...filters, excludeAllergens: undefined })}
                  >
                    Bỏ chọn
                  </button>
                )}
                <button
                  type="button"
                  className="account-button account-button--primary menu-popover-done"
                  onClick={() => {
                    setAllergenOpen(false)
                    allergenTrigger.current?.focus()
                  }}
                >
                  Xong
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="menu-filter-toggles">
          <label className="menu-veg-toggle">
            <input
              type="checkbox"
              checked={Boolean(filters.vegetarian)}
              onChange={(event) => handleVegetarianChange(event.target.checked)}
            />
            <span>Chỉ món chay</span>
          </label>
          {hasActiveFilters && (
            <button type="button" className="menu-text-action" onClick={handleReset}>
              Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {detectedPreset === 'custom' && (
        <div className="menu-custom-price-row">
          <div className="account-field">
            <label htmlFor={`${priceId}-min`}>Giá tối thiểu (VND)</label>
            <input
              id={`${priceId}-min`}
              type="number"
              min="0"
              step="1000"
              value={minDraft}
              onChange={(event) => setMinDraft(event.target.value)}
              placeholder="Ví dụ 50000"
            />
          </div>
          <div className="account-field">
            <label htmlFor={`${priceId}-max`}>Giá tối đa (VND)</label>
            <input
              id={`${priceId}-max`}
              type="number"
              min="0"
              step="1000"
              value={maxDraft}
              onChange={(event) => setMaxDraft(event.target.value)}
              placeholder="Ví dụ 200000"
            />
          </div>
          <button type="submit" className="account-button account-button--primary">Áp dụng giá</button>
        </div>
      )}
    </form>
  )
}
