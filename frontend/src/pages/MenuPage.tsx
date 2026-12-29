import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { listMenuCategories, listMenuItems, type MenuFilters } from '../api/menuApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { MenuDishCard } from '../components/menu/MenuDishCard'
import { MenuFieldsLoading } from '../components/menu/MenuFieldsLoading'
import { MenuLoadError } from '../components/menu/MenuFields'
import { MenuFilterBar } from '../components/menu/MenuFilterBar'
import { MenuHero } from '../components/menu/MenuHero'
import '../components/menu/MenuPages.css'
import type { MenuCategory, MenuItem } from '../types/api'
import { readBookingCart, saveBookingCart } from '../utils/bookingCart'
import { bookingTotal, type BookingItem } from '../utils/booking'
import { countCartDishes, menuError, toggleMenuCartItem } from '../utils/menu'
import { formatVnd } from '../utils/format'

export default function MenuPage() {
  const [categories, setCategories] = useState<MenuCategory[]>([])
  const [categoriesError, setCategoriesError] = useState('')
  const [filters, setFilters] = useState<MenuFilters>({})
  const [feedbackError, setFeedbackError] = useState('')
  const [result, setResult] = useState<{ items: MenuItem[]; error?: string } | null>(null)
  const [loading, setLoading] = useState(true)
  const [cart, setCart] = useState<BookingItem[]>(() => readBookingCart())
  const [filterResetKey, setFilterResetKey] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const requestRef = useRef<AbortController | null>(null)

  function load(nextFilters: MenuFilters) {
    requestRef.current?.abort()
    const controller = new AbortController()
    requestRef.current = controller
    setFilters(nextFilters)
    setFeedbackError('')
    setLoading(true)
    listMenuItems(nextFilters, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setResult({ items })
          setLoading(false)
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setResult({ items: [], error: menuError(cause, 'Không thể tải thực đơn lúc này.') })
          setLoading(false)
        }
      })
  }

  function resetAllFilters() {
    setFilterResetKey((value) => value + 1)
    load({})
  }

  useEffect(() => {
    const controller = new AbortController()
    listMenuCategories(controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setCategories(items)
          setCategoriesError('')
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setCategoriesError(menuError(cause, 'Không thể tải danh mục món.'))
        }
      })
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    const controller = new AbortController()
    requestRef.current = controller
    listMenuItems({}, controller.signal)
      .then((items) => {
        if (!controller.signal.aborted) {
          setResult({ items })
          setLoading(false)
        }
      })
      .catch((cause) => {
        if (!controller.signal.aborted) {
          setResult({ items: [], error: menuError(cause, 'Không thể tải thực đơn lúc này.') })
          setLoading(false)
        }
      })
    return () => {
      controller.abort()
      requestRef.current?.abort()
    }
  }, [])

  useEffect(() => {
    const syncCart = () => setCart(readBookingCart())
    window.addEventListener('pageshow', syncCart)
    return () => window.removeEventListener('pageshow', syncCart)
  }, [])

  function handleApplyFilters(next: MenuFilters) {
    if (next.minPrice && next.maxPrice && Number(next.minPrice) > Number(next.maxPrice)) {
      setFeedbackError('Giá tối thiểu không được lớn hơn giá tối đa.')
      return
    }
    load(next)
  }

  function handleToggleDish(item: MenuItem) {
    const next = toggleMenuCartItem(cart, item)
    if (next.error) {
      setFeedbackError(next.error)
      return
    }
    setFeedbackError('')
    setCart(next.items)
    saveBookingCart(next.items)
  }

  const categoryNames = new Map(categories.map(({ id, name }) => [id, name]))
  const selectedIds = new Set(cart.map((entry) => entry.menuItemId))
  const cartCount = countCartDishes(cart)
  const cartSubtotal = bookingTotal(cart)

  return (
    <section className="flex flex-col gap-4 md:gap-5" aria-labelledby="menu-title">
      <MenuHero cartCount={cartCount} />

      <MenuFilterBar
        key={filterResetKey}
        categories={categories}
        filters={filters}
        onApply={handleApplyFilters}
        onReset={resetAllFilters}
      />

      <AccountFeedback error={feedbackError || (!result?.error ? categoriesError : '')} />

      {(result === null || (loading && result.items.length === 0)) && <MenuFieldsLoading />}
      <span className="sr-only" role="status" aria-live="polite">
        {loading && result !== null ? 'Đang tìm món…' : ''}
      </span>
      {result?.error && (
        <MenuLoadError
          error={result.error}
          retry={() => {
            if (categoriesError) setAttempt((value) => value + 1)
            load(filters)
          }}
        />
      )}

      {result && !result.error && result.items.length === 0 && !loading && (
        <div className="bg-light-surface-container-low border border-[#E2D6C3] rounded-2xl p-gutter-xl text-center flex flex-col items-center gap-3">
          <p className="font-title text-title-md text-light-on-surface m-0">
            Không tìm thấy món phù hợp với bộ lọc hiện tại
          </p>
          <button
            type="button"
            className="px-4 py-2 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md cursor-pointer"
            onClick={resetAllFilters}
          >
            Xem tất cả món
          </button>
        </div>
      )}

      {result && result.items.length > 0 && (
        <div
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-lg items-stretch transition-opacity duration-150 ${
            loading ? 'opacity-60' : 'opacity-100'
          }`}
          aria-busy={loading}
        >
          {result.items.map((item) => (
            <MenuDishCard
              key={item.id}
              item={item}
              categoryName={categoryNames.get(item.categoryId)}
              selected={selectedIds.has(item.id)}
              onToggleSelect={handleToggleDish}
            />
          ))}
        </div>
      )}

      {cartCount > 0 && (
        <div
          id="sticky-cart-bar"
          className="sticky bottom-3 z-20 bg-[#1B2E22]/95 backdrop-blur-md text-white border border-white/15 rounded-2xl px-4 py-3 shadow-xl flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2 text-body-md">
            <span className="material-symbols-outlined text-amber-300" aria-hidden="true">shopping_bag</span>
            <span>
              Đã chọn <strong className="font-mono tabular-nums">{cartCount}</strong> món · Tạm tính{' '}
              <strong className="font-mono text-amber-300 tabular-nums">{formatVnd(cartSubtotal)}</strong>
            </span>
          </div>
          <Link
            to="/booking"
            className="min-h-[44px] inline-flex items-center px-5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#1E140B] font-label text-label-lg no-underline shadow-md"
          >
            Đặt bàn ngay →
          </Link>
        </div>
      )}
    </section>
  )
}
