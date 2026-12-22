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
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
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
    <form
      className="bg-white/95 backdrop-blur-sm border border-[#E2D6C3] rounded-2xl p-gutter-md shadow-sm flex flex-col gap-gutter-md"
      onSubmit={submitSearch}
    >
      <div className="flex items-end gap-2">
        <div className="flex-1 flex flex-col gap-1">
          <label htmlFor={searchId} className="font-label text-label-md text-light-on-surface">
            Tìm theo tên món
          </label>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <span
                className="material-symbols-outlined absolute left-3 text-light-on-surface-variant text-title-md pointer-events-none"
                aria-hidden="true"
              >
                search
              </span>
              <input
                id={searchId}
                type="search"
                value={keyword}
                onChange={(event) => setKeyword(event.target.value)}
                placeholder="Cơm gà, Trà đào, Phở..."
                className="w-full min-h-[44px] rounded-xl border border-light-outline-variant bg-white pl-10 pr-3 py-2 text-body-md text-light-on-surface"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer shrink-0"
            >
              Tìm
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setMobileFiltersOpen((value) => !value)}
          aria-expanded={mobileFiltersOpen}
          className="md:hidden inline-flex items-center gap-1.5 min-h-[44px] px-3 py-2 rounded-xl border border-light-outline-variant bg-light-surface-container-low font-label text-label-md shrink-0 cursor-pointer"
        >
          <span className="material-symbols-outlined text-title-md text-light-primary" aria-hidden="true">
            tune
          </span>
          <span>Bộ lọc</span>
        </button>
      </div>

      <div
        className={`${mobileFiltersOpen ? 'grid' : 'hidden'} md:grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-end`}
      >
        <div className="md:col-span-3 flex flex-col gap-1">
          <label htmlFor={categoryId} className="font-label text-label-md text-light-on-surface">
            Danh mục
          </label>
          <select
            id={categoryId}
            value={filters.categoryId ?? ''}
            onChange={(event) => handleCategoryChange(event.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-light-outline-variant px-3 py-2 text-body-md bg-white"
          >
            <option value="">Tất cả</option>
            {categories.map((category) => (
              <option key={category.id} value={String(category.id)}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-3 flex flex-col gap-1">
          <label htmlFor={priceId} className="font-label text-label-md text-light-on-surface">
            Khoảng giá
          </label>
          <select
            id={priceId}
            value={detectedPreset}
            onChange={(event) => handlePriceChange(event.target.value as PriceRangePreset)}
            className="w-full min-h-[44px] rounded-xl border border-light-outline-variant px-3 py-2 text-body-md bg-white"
          >
            {priceRangePresets.map((preset) => (
              <option key={preset.value} value={preset.value}>
                {preset.label}
              </option>
            ))}
            <option value="custom">Nhập khoảng tùy chỉnh...</option>
          </select>
        </div>

        <div className="md:col-span-3 relative flex flex-col gap-1" ref={popoverRef}>
          <span className="font-label text-label-md text-light-on-surface" id={allergenLabelId}>
            Loại trừ chất dị ứng
          </span>
          <button
            type="button"
            ref={allergenTrigger}
            aria-labelledby={`${allergenLabelId} ${allergenSummaryId}`}
            aria-expanded={allergenOpen}
            aria-controls={allergenOpen ? allergenPanelId : undefined}
            onClick={() => setAllergenOpen((open) => !open)}
            className="w-full min-h-[44px] rounded-xl border border-light-outline-variant px-3 py-2 text-body-md bg-white flex items-center justify-between gap-2 text-left cursor-pointer"
          >
            <span id={allergenSummaryId} className="truncate">
              {allergenSummary}
            </span>
            <span className="material-symbols-outlined text-title-md text-light-on-surface-variant" aria-hidden="true">
              expand_more
            </span>
          </button>

          {allergenOpen && (
            <div
              id={allergenPanelId}
              className="absolute left-0 top-full mt-2 z-20 w-72 max-w-[90vw] rounded-2xl border border-[#E2D6C3] bg-white p-3.5 shadow-xl flex flex-col gap-2.5"
              role="region"
              aria-label="Chọn chất dị ứng cần loại trừ"
            >
              <p className="text-body-sm text-light-on-surface-variant m-0">
                Khi chọn loại trừ, kết quả chỉ gồm món đã khai báo dị ứng.
              </p>
              <div className="grid grid-cols-2 gap-1.5">
                {allergenEntries.map(([code, label]) => (
                  <label key={code} className="inline-flex items-center gap-2 text-body-sm cursor-pointer">
                    <input
                      type="checkbox"
                      checked={excluded.includes(code)}
                      onChange={() => toggleAllergen(code)}
                      className="rounded border-light-outline-variant text-light-primary"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-light-outline-variant">
                {excluded.length > 0 && (
                  <button
                    type="button"
                    className="px-2.5 py-1 text-label-sm font-label text-light-secondary underline cursor-pointer"
                    onClick={() => onApply({ ...filters, excludeAllergens: undefined })}
                  >
                    Bỏ chọn
                  </button>
                )}
                <button
                  type="button"
                  className="px-3 py-1.5 rounded-lg bg-light-primary text-light-on-primary font-label text-label-sm cursor-pointer"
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

        <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-2 pb-2">
          <label className="inline-flex items-center gap-2 font-label text-label-md cursor-pointer">
            <input
              type="checkbox"
              checked={Boolean(filters.vegetarian)}
              onChange={(event) => handleVegetarianChange(event.target.checked)}
              className="w-4 h-4 rounded border-light-outline-variant text-light-primary"
            />
            <span>Chỉ món chay</span>
          </label>
          {hasActiveFilters && (
            <button
              type="button"
              className="font-label text-label-sm text-light-primary underline cursor-pointer"
              onClick={handleReset}
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      </div>

      {detectedPreset === 'custom' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md items-end pt-2 border-t border-light-outline-variant">
          <div className="flex flex-col gap-1">
            <label htmlFor={`${priceId}-min`} className="font-label text-label-sm text-light-on-surface-variant">
              Giá tối thiểu (VND)
            </label>
            <input
              id={`${priceId}-min`}
              type="number"
              min="0"
              step="1000"
              value={minDraft}
              onChange={(event) => setMinDraft(event.target.value)}
              placeholder="Ví dụ 50000"
              className="min-h-[44px] rounded-xl border border-light-outline-variant px-3 py-2 font-mono text-mono-md bg-white"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor={`${priceId}-max`} className="font-label text-label-sm text-light-on-surface-variant">
              Giá tối đa (VND)
            </label>
            <input
              id={`${priceId}-max`}
              type="number"
              min="0"
              step="1000"
              value={maxDraft}
              onChange={(event) => setMaxDraft(event.target.value)}
              placeholder="Ví dụ 200000"
              className="min-h-[44px] rounded-xl border border-light-outline-variant px-3 py-2 font-mono text-mono-md bg-white"
            />
          </div>
          <button
            type="submit"
            className="min-h-[44px] px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 cursor-pointer"
          >
            Áp dụng giá
          </button>
        </div>
      )}
    </form>
  )
}
