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

type DropdownOption = { value: string; label: string }

function FilterDropdown({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: string
  options: DropdownOption[]
  onChange: (value: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const labelId = useId()
  const valueId = useId()
  const listboxId = useId()

  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value))
  const selectedLabel = options[selectedIndex]?.label ?? options[0]?.label ?? ''

  useEffect(() => {
    if (!open) return
    const handlePointer = (event: PointerEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && containerRef.current?.contains(document.activeElement)) {
        event.preventDefault()
        setOpen(false)
        triggerRef.current?.focus()
      }
    }
    document.addEventListener('pointerdown', handlePointer)
    document.addEventListener('keydown', handleKey)
    return () => {
      document.removeEventListener('pointerdown', handlePointer)
      document.removeEventListener('keydown', handleKey)
    }
  }, [open])

  function openMenu(initialIndex = selectedIndex) {
    setActiveIndex(initialIndex)
    setOpen(true)
  }

  function selectOption(nextValue: string) {
    setOpen(false)
    if (nextValue !== value) onChange(nextValue)
    triggerRef.current?.focus()
  }

  function handleTriggerKeyDown(event: React.KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openMenu(selectedIndex)
        return
      }
      setActiveIndex((current) => {
        const delta = event.key === 'ArrowDown' ? 1 : -1
        return (current + delta + options.length) % options.length
      })
    } else if (event.key === 'Home' && open) {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End' && open) {
      event.preventDefault()
      setActiveIndex(options.length - 1)
    } else if ((event.key === 'Enter' || event.key === ' ') && open) {
      event.preventDefault()
      const option = options[activeIndex]
      if (option) selectOption(option.value)
    } else if (event.key === 'Tab' && open) {
      setOpen(false)
    }
  }

  return (
    <div className="relative flex flex-col gap-1" ref={containerRef}>
      <span id={labelId} className="font-label text-label-md text-light-on-surface">
        {label}
      </span>
      <button
        type="button"
        ref={triggerRef}
        aria-haspopup="listbox"
        aria-labelledby={`${labelId} ${valueId}`}
        aria-expanded={open}
        aria-controls={open ? listboxId : undefined}
        aria-activedescendant={open ? `${listboxId}-opt-${activeIndex}` : undefined}
        onClick={() => (open ? setOpen(false) : openMenu(selectedIndex))}
        onKeyDown={handleTriggerKeyDown}
        className={`w-full min-h-[44px] rounded-xl border bg-white px-3 py-2 text-body-md text-light-on-surface flex items-center justify-between gap-2 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary/20 ${
          open ? 'border-light-primary ring-2 ring-light-primary/20' : 'border-light-outline-variant hover:border-light-primary'
        }`}
      >
        <span id={valueId} className="truncate">
          {selectedLabel}
        </span>
        <span
          className={`material-symbols-outlined text-title-md text-light-on-surface-variant shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
          aria-hidden="true"
        >
          expand_more
        </span>
      </button>

      {open && (
        <ul
          id={listboxId}
          role="listbox"
          aria-labelledby={labelId}
          className="absolute left-0 top-full mt-2 z-40 w-full min-w-[12rem] max-w-[calc(100vw-3rem)] max-h-72 overflow-y-auto rounded-2xl border border-[#E2D6C3] bg-white p-1.5 shadow-xl list-none m-0 flex flex-col gap-0.5"
        >
          {options.map((option, index) => {
            const isSelected = option.value === value
            const isActive = index === activeIndex
            return (
              <li
                key={option.value}
                id={`${listboxId}-opt-${index}`}
                role="option"
                aria-selected={isSelected}
                onMouseEnter={() => setActiveIndex(index)}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectOption(option.value)}
                className={`min-h-[42px] px-3 py-2 rounded-xl text-body-md flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-light-primary-container/75 text-light-on-primary-container font-medium'
                    : isActive
                      ? 'bg-light-surface-container-low text-light-on-surface'
                      : 'text-light-on-surface'
                }`}
              >
                <span className="truncate">{option.label}</span>
                {isSelected && (
                  <span className="material-symbols-outlined text-title-sm text-light-primary shrink-0" aria-hidden="true">
                    check
                  </span>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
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
  const searchTimerRef = useRef<number | null>(null)
  const latestRef = useRef({ filters, onApply })
  useEffect(() => {
    latestRef.current = { filters, onApply }
  }, [filters, onApply])
  const searchId = useId()
  const priceId = useId()
  const allergenPanelId = useId()
  const allergenLabelId = useId()
  const allergenSummaryId = useId()

  function cancelPendingSearch() {
    if (searchTimerRef.current !== null) {
      window.clearTimeout(searchTimerRef.current)
      searchTimerRef.current = null
    }
  }

  useEffect(() => () => cancelPendingSearch(), [])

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

  function handleKeywordChange(value: string) {
    setKeyword(value)
    cancelPendingSearch()
    const trimmed = value.trim()
    const currentKeyword = latestRef.current.filters.keyword ?? ''
    if (trimmed === currentKeyword) return
    if (trimmed === '') {
      latestRef.current.onApply({
        ...latestRef.current.filters,
        keyword: undefined,
      })
      return
    }
    searchTimerRef.current = window.setTimeout(() => {
      searchTimerRef.current = null
      const { filters: latestFilters, onApply: apply } = latestRef.current
      if ((latestFilters.keyword ?? '') === trimmed) return
      apply({
        ...latestFilters,
        keyword: trimmed,
      })
    }, 300)
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault()
    cancelPendingSearch()
    const trimmed = keyword.trim()
    onApply({
      ...filters,
      keyword: trimmed || undefined,
      minPrice: customPriceOpen ? (minDraft.trim() || undefined) : filters.minPrice,
      maxPrice: customPriceOpen ? (maxDraft.trim() || undefined) : filters.maxPrice,
    })
  }

  function handleCategoryChange(value: string) {
    cancelPendingSearch()
    onApply({ ...filters, keyword: keyword.trim() || undefined, categoryId: value || undefined })
  }

  function handlePriceChange(preset: PriceRangePreset) {
    cancelPendingSearch()
    if (preset === 'custom') {
      setCustomPriceOpen(true)
      return
    }
    setCustomPriceOpen(false)
    const next = applyPricePreset({ ...filters, keyword: keyword.trim() || undefined }, preset)
    onApply(next)
  }

  function toggleAllergen(code: MenuAllergen) {
    cancelPendingSearch()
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
    cancelPendingSearch()
    onApply({
      ...filters,
      keyword: keyword.trim() || undefined,
      vegetarian: checked ? true : undefined,
    })
  }

  function handleReset() {
    cancelPendingSearch()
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

  const categoryOptions: DropdownOption[] = [
    { value: '', label: 'Tất cả' },
    ...categories.map((category) => ({ value: String(category.id), label: category.name })),
  ]
  const priceOptions: DropdownOption[] = [
    ...priceRangePresets.map((preset) => ({ value: preset.value, label: preset.label })),
    { value: 'custom', label: 'Nhập khoảng tùy chỉnh...' },
  ]

  return (
    <form
      className="relative z-20 bg-[#FFFBF4]/88 backdrop-blur-md border border-[#E2D6C3]/90 rounded-2xl p-4 md:p-5 shadow-md flex flex-col gap-3.5"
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
                spellCheck={false}
                onChange={(event) => handleKeywordChange(event.target.value)}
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
        className={`${mobileFiltersOpen ? 'grid' : 'hidden'} md:grid grid-cols-1 md:grid-cols-[repeat(3,minmax(0,1fr))_auto] gap-3 md:gap-4 items-end`}
      >
        <div>
          <FilterDropdown
            label="Danh mục"
            value={filters.categoryId ?? ''}
            options={categoryOptions}
            onChange={handleCategoryChange}
          />
        </div>

        <div>
          <FilterDropdown
            label="Khoảng giá"
            value={detectedPreset}
            options={priceOptions}
            onChange={(value) => handlePriceChange(value as PriceRangePreset)}
          />
        </div>

        <div className="relative flex flex-col gap-1" ref={popoverRef}>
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
            className={`w-full min-h-[44px] rounded-xl border bg-white px-3 py-2 text-body-md text-light-on-surface flex items-center justify-between gap-2 text-left cursor-pointer transition-colors focus-visible:outline-none focus-visible:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary/20 ${
              allergenOpen ? 'border-light-primary ring-2 ring-light-primary/20' : 'border-light-outline-variant hover:border-light-primary'
            }`}
          >
            <span id={allergenSummaryId} className="truncate">
              {allergenSummary}
            </span>
            <span
              className={`material-symbols-outlined text-title-md text-light-on-surface-variant shrink-0 transition-transform duration-150 ${
                allergenOpen ? 'rotate-180' : ''
              }`}
              aria-hidden="true"
            >
              expand_more
            </span>
          </button>

          {allergenOpen && (
            <div
              id={allergenPanelId}
              className="absolute left-0 top-full mt-2 z-40 w-72 max-w-[calc(100vw-3rem)] max-h-[65svh] overflow-y-auto rounded-2xl border border-[#E2D6C3] bg-white p-3.5 shadow-xl flex flex-col gap-2.5"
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
                    onClick={() => {
                      cancelPendingSearch()
                      onApply({ ...filters, keyword: keyword.trim() || undefined, excludeAllergens: undefined })
                    }}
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

        <div className="flex items-center gap-2.5 flex-wrap md:flex-nowrap">
          <label
            className={`min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border font-label text-label-md whitespace-nowrap cursor-pointer transition-colors ${
              filters.vegetarian
                ? 'bg-light-primary-container border-light-primary text-light-on-primary-container'
                : 'bg-white border-light-outline-variant text-light-on-surface hover:border-light-primary'
            }`}
          >
            <input
              type="checkbox"
              checked={Boolean(filters.vegetarian)}
              onChange={(event) => handleVegetarianChange(event.target.checked)}
              className="w-4 h-4 rounded border-light-outline-variant text-light-primary accent-[#2F523B]"
            />
            <span>Chỉ món chay</span>
          </label>
          {hasActiveFilters && (
            <button
              type="button"
              className="min-h-[44px] px-2 font-label text-label-sm text-light-primary underline whitespace-nowrap cursor-pointer"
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
