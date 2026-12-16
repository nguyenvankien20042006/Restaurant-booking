import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { listMenuCategories, listMenuItems } from '../api/menuApi'
import type { MenuFilters } from '../api/menuApi'
import { AccountFeedback, AccountField } from '../components/account/AccountFields'
import { AllergenFields, MenuAvailabilityBadge, MenuLoadError } from '../components/menu/MenuFields'
import type { MenuAllergen, MenuCategory, MenuItem } from '../types/api'
import { formatVnd } from '../utils/format'
import { allergenLabels, canSelectMenuItem, menuError } from '../utils/menu'

export default function MenuPage() {
  const [categories, setCategories] = useState<MenuCategory[]>([])
  const [categoryError, setCategoryError] = useState('')
  const [categoryAttempt, setCategoryAttempt] = useState(0)
  const [filters, setFilters] = useState<MenuFilters>({})
  const [filterError, setFilterError] = useState('')
  const [result, setResult] = useState<{ items: MenuItem[]; error?: string } | null>(null)
  const [selected, setSelected] = useState<number[]>([])

  useEffect(() => {
    const controller = new AbortController()
    void listMenuCategories(controller.signal).then((loaded) => {
      if (!controller.signal.aborted) setCategories(loaded)
    }, (cause: unknown) => {
      if (!controller.signal.aborted) setCategoryError(menuError(cause, 'Không thể tải danh mục món.'))
    })
    return () => controller.abort()
  }, [categoryAttempt])

  useEffect(() => {
    const controller = new AbortController()
    void listMenuItems(filters, controller.signal).then((items) => {
      if (controller.signal.aborted) return
      setResult({ items })
      const unavailable = new Set(items.filter((item) => !canSelectMenuItem(item)).map((item) => item.id))
      setSelected((previous) => previous.filter((id) => !unavailable.has(id)))
    }, (cause: unknown) => {
      if (!controller.signal.aborted) {
        setResult({ items: [], error: menuError(cause, 'Không thể tải thực đơn.') })
      }
    })
    return () => controller.abort()
  }, [filters])

  function load(next: MenuFilters) {
    setFilterError('')
    setResult(null)
    setFilters(next)
  }

  function applyFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const minPrice = String(data.get('minPrice'))
    const maxPrice = String(data.get('maxPrice'))
    if (minPrice && maxPrice && Number(minPrice) > Number(maxPrice)) {
      setFilterError('Giá tối thiểu phải nhỏ hơn hoặc bằng giá tối đa.')
      return
    }
    load({
      keyword: String(data.get('keyword')),
      categoryId: String(data.get('categoryId')),
      minPrice,
      maxPrice,
      vegetarian: data.has('vegetarian'),
      excludeAllergens: data.getAll('excludeAllergens') as MenuAllergen[],
    })
  }

  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]))

  return (
    <section className="menu-page" aria-labelledby="menu-title">
      <h1 id="menu-title">Thực đơn</h1>
      <form className="account-card account-form" onSubmit={applyFilters} onReset={() => load({})}>
        <div className="menu-filter-fields">
          <AccountField label="Tên món" name="keyword" type="search" maxLength={255} />
          <label className="account-field">
            <span>Danh mục</span>
            <select name="categoryId">
              <option value="">Tất cả danh mục</option>
              {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
            </select>
          </label>
          <AccountField label="Giá tối thiểu (VND)" name="minPrice" type="number" min="0" step="any" />
          <AccountField label="Giá tối đa (VND)" name="maxPrice" type="number" min="0" step="any" />
        </div>
        {categoryError && <MenuLoadError error={categoryError} retry={() => {
          setCategoryError('')
          setCategoryAttempt((value) => value + 1)
        }} />}
        <label className="menu-check"><input type="checkbox" name="vegetarian" /> Chỉ hiện món chay</label>
        <AllergenFields title="Loại trừ chất gây dị ứng" name="excludeAllergens" />
        <p className="account-hint">Khi chọn loại trừ, kết quả chỉ gồm món đã khai báo dị ứng.</p>
        <AccountFeedback error={filterError} />
        <div className="account-actions">
          <button className="account-button account-button--primary" type="submit">Lọc thực đơn</button>
          <button className="account-button" type="reset">Xóa bộ lọc</button>
        </div>
      </form>
      <div className="menu-results" aria-busy={!result}>
        {!result && <p role="status">Đang tải thực đơn…</p>}
        {result?.error && <MenuLoadError error={result.error} retry={() => load({ ...filters })} />}
        {result && !result.error && (
          <>
            <div className="menu-results-summary">
              <p role="status">{result.items.length ? `${result.items.length} món` : 'Không có món phù hợp.'}</p>
              {selected.length > 0 && <p role="status">Đã chọn {selected.length} món</p>}
            </div>
            <ul className="menu-grid">
              {result.items.map((item) => {
                const isSelected = selected.includes(item.id)
                return (
                  <li key={item.id} className="account-card menu-dish">
                    {item.imageUrl && <img src={item.imageUrl} alt="" decoding="async"
                      width="400" height="240" referrerPolicy="no-referrer" />}
                    <div className="menu-dish-heading">
                      <h2>{item.nameVi}</h2>
                      <MenuAvailabilityBadge item={item} />
                    </div>
                    {item.nameEn && <p lang="en" className="account-muted">{item.nameEn}</p>}
                    <p>{[categoryNames.get(item.categoryId), item.vegetarian && 'Món chay',
                      item.spicyLevel > 0 && `Độ cay ${item.spicyLevel}/3`,
                      `Khẩu phần ${item.servingSize} người`].filter(Boolean).join(' · ')}</p>
                    <p className="account-muted">{item.allergens === null ? 'Chưa khai báo dị ứng.'
                      : item.allergens.length === 0 ? 'Đã khai báo, không có chất gây dị ứng trong danh sách.'
                        : `Dị ứng: ${item.allergens.map((code) => allergenLabels[code]).join(', ')}`}</p>
                    <div className="menu-dish-footer">
                      <strong>{formatVnd(item.priceExact ?? item.price)}</strong>
                      <button className="account-button" type="button" disabled={!canSelectMenuItem(item)}
                        aria-label={`${isSelected ? 'Bỏ chọn' : 'Thêm'} ${item.nameVi}`}
                        onClick={() => setSelected((previous) => previous.includes(item.id)
                          ? previous.filter((id) => id !== item.id) : [...previous, item.id])}>
                        {isSelected ? 'Bỏ chọn' : 'Thêm món'}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  )
}
