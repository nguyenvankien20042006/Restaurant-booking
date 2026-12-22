import { useEffect, useState } from 'react'
import {
  deleteMenuCategory,
  deleteMenuItem,
  listAdminCategories,
  listAdminItems,
  saveMenuCategory,
  saveMenuItem,
  updateMenuVisibility,
} from '../api/menuApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { CategoryForm, ItemForm } from '../components/menu/AdminMenuForms'
import { MenuAvailabilityBadge, MenuLoadError } from '../components/menu/MenuFields'
import type { MenuCategory, MenuItem } from '../types/api'
import { resolveDishImageUrl } from '../utils/dishImages'
import { formatVnd } from '../utils/format'
import { menuError } from '../utils/menu'

type Editor = { type: 'category'; category?: MenuCategory } | { type: 'item'; item?: MenuItem }
type MenuData = { categories: MenuCategory[]; items: MenuItem[] }

export default function AdminMenuPage() {
  const [menu, setMenu] = useState<MenuData | null>(null)
  const [editor, setEditor] = useState<Editor | null>(null)
  const [attempt, setAttempt] = useState(0)
  const [busy, setBusy] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    const controller = new AbortController()
    void Promise.all([listAdminCategories(controller.signal), listAdminItems(controller.signal)]).then(
      ([categories, items]) => {
        if (!controller.signal.aborted) setMenu({ categories, items })
      },
      (cause: unknown) => {
        if (!controller.signal.aborted) setLoadError(menuError(cause, 'Không thể tải dữ liệu quản trị thực đơn.'))
      },
    )
    return () => controller.abort()
  }, [attempt])

  function reload() {
    setLoadError('')
    setMenu(null)
    setAttempt((value) => value + 1)
  }

  function openEditor(next: Editor | null) {
    setError('')
    setMessage('')
    setEditor(next)
  }

  async function mutate(action: () => Promise<unknown>, success: string, closeEditor = false) {
    if (busy) return
    setBusy(true)
    setError('')
    setMessage('')
    try {
      await action()
      if (closeEditor) setEditor(null)
      setMessage(success)
      reload()
    } catch (cause) {
      setError(menuError(cause, 'Không thể cập nhật thực đơn. Vui lòng thử lại.'))
    } finally {
      setBusy(false)
    }
  }

  function remove(target: Editor) {
    if (target.type === 'category' && target.category) {
      const { name, id } = target.category
      if (window.confirm(`Xóa danh mục “${name}”?`)) {
        void mutate(() => deleteMenuCategory(id), 'Đã xóa danh mục.')
      }
    }
    if (target.type === 'item' && target.item) {
      const { nameVi, id } = target.item
      if (window.confirm(`Xóa món “${nameVi}”?`)) {
        void mutate(() => deleteMenuItem(id), 'Đã xóa món.')
      }
    }
  }

  const categoryNames = new Map(menu?.categories.map(({ id, name }) => [id, name]))

  return (
    <section className="flex flex-col gap-gutter-md" aria-labelledby="admin-menu-title">
      <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm p-gutter-md">
        <h1 id="admin-menu-title" className="font-headline text-headline-lg-mobile md:text-headline-lg m-0 text-light-on-surface">
          Quản lý Danh mục &amp; Thực đơn
        </h1>
        <p className="text-body-sm text-light-on-surface-variant m-0 mt-1">
          Thêm, sửa, xóa danh mục &amp; món; nhập giá trực tiếp, ẩn/hiện món trên thực đơn công khai.
        </p>
      </div>

      <AccountFeedback message={message} />
      {!editor && <AccountFeedback error={error} />}
      {loadError && <MenuLoadError error={loadError} retry={reload} />}
      {!menu && !loadError && <p className="text-body-md text-light-on-surface-variant m-0" role="status">Đang tải dữ liệu thực đơn…</p>}

      {menu && (
        <div className="flex flex-col gap-gutter-md">
          {/* Categories Section */}
          <section
            className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm overflow-hidden"
            aria-labelledby="category-management-title"
          >
            <div className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2">
              <h2 id="category-management-title" className="font-title text-title-md m-0 text-light-on-surface">
                Danh mục
              </h2>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-xl border border-light-primary text-light-primary font-label text-label-md hover:bg-light-primary-container/25 cursor-pointer disabled:opacity-50"
                disabled={busy || !!editor}
                onClick={() => openEditor({ type: 'category' })}
              >
                + Thêm danh mục
              </button>
            </div>

            {editor?.type === 'category' && (
              <div className="p-gutter-md border-b border-light-outline-variant bg-light-surface-container-low/50 flex flex-col gap-3">
                <CategoryForm
                  key={editor.category?.id ?? 'new'}
                  category={editor.category}
                  busy={busy}
                  cancel={() => openEditor(null)}
                  save={(data) => void mutate(() => saveMenuCategory(data, editor.category?.id), 'Đã lưu danh mục.', true)}
                />
                <AccountFeedback error={error} />
              </div>
            )}

            {!menu.categories.length && <p className="p-4 text-body-sm text-light-on-surface-variant m-0">Chưa có danh mục.</p>}
            {!!menu.categories.length && (
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="category-management-title">
                <table className="w-full text-left border-collapse" aria-labelledby="category-management-title">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Danh mục</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Thứ tự</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Trạng thái</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {menu.categories.map((category) => (
                      <tr key={category.id} className="hover:bg-light-surface-container-low transition-colors">
                        <th scope="row" className="px-4 py-3 text-left">
                          <span className="font-title text-title-sm text-light-on-surface block">{category.name}</span>
                          {category.description && (
                            <span className="text-body-sm text-light-on-surface-variant font-normal">{category.description}</span>
                          )}
                        </th>
                        <td className="px-4 py-3 font-mono text-mono-sm">{category.sortOrder}</td>
                        <td className="px-4 py-3">
                          <span
                            className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                              category.active
                                ? 'bg-success-container text-on-success-container'
                                : 'bg-light-surface-container-high text-light-on-surface-variant'
                            }`}
                          >
                            {category.active ? 'Hoạt động' : 'Ngừng hoạt động'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap gap-1.5 justify-end">
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                              disabled={busy || !!editor}
                              aria-label={`Sửa danh mục ${category.name}`}
                              onClick={() => openEditor({ type: 'category', category })}
                            >
                              Sửa
                            </button>
                            <button
                              type="button"
                              className="px-3 py-1 rounded-lg border border-light-error/50 text-light-error bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                              disabled={busy || !!editor}
                              aria-label={`Xóa danh mục ${category.name}`}
                              onClick={() => remove({ type: 'category', category })}
                            >
                              Xóa
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Menu Items Section */}
          <section
            className="bg-white/95 border border-[#E2D6C3] rounded-2xl shadow-sm overflow-hidden"
            aria-labelledby="item-management-title"
          >
            <div className="px-4 py-3 border-b border-light-outline-variant bg-light-surface-container-low flex flex-wrap items-center justify-between gap-2">
              <h2 id="item-management-title" className="font-title text-title-md m-0 text-light-on-surface">
                Món ăn
              </h2>
              <button
                type="button"
                className="px-3.5 py-1.5 rounded-xl bg-light-primary text-light-on-primary font-label text-label-md hover:opacity-95 shadow-sm cursor-pointer disabled:opacity-50"
                disabled={busy || !!editor || !menu.categories.length}
                onClick={() => openEditor({ type: 'item' })}
              >
                + Thêm món
              </button>
            </div>

            {!menu.categories.length && <p className="p-4 text-body-sm text-light-on-surface-variant m-0">Tạo danh mục trước khi thêm món.</p>}

            {editor?.type === 'item' && (
              <div className="p-gutter-md border-b border-light-outline-variant bg-light-surface-container-low/50 flex flex-col gap-3">
                <ItemForm
                  key={editor.item?.id ?? 'new'}
                  item={editor.item}
                  categories={menu.categories}
                  busy={busy}
                  cancel={() => openEditor(null)}
                  save={(data) => void mutate(() => saveMenuItem(data, editor.item?.id), 'Đã lưu món.', true)}
                />
                <AccountFeedback error={error} />
              </div>
            )}

            {!menu.items.length && <p className="p-4 text-body-sm text-light-on-surface-variant m-0">Chưa có món.</p>}
            {!!menu.items.length && (
              <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="item-management-title">
                <table className="w-full text-left border-collapse" aria-labelledby="item-management-title">
                  <thead className="bg-light-surface-container-low border-b border-light-outline-variant">
                    <tr>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Món ăn</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Đơn giá (VNĐ)</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Phục vụ</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md">Hiển thị</th>
                      <th scope="col" className="px-4 py-3 font-label text-label-md text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-light-outline-variant">
                    {menu.items.map((item) => {
                      const imgUrl = resolveDishImageUrl(item.nameVi, item.imageUrl)
                      return (
                        <tr key={item.id} className="hover:bg-light-surface-container-low transition-colors">
                          <th scope="row" className="px-4 py-3 text-left">
                            <div className="flex items-center gap-3">
                              {imgUrl && (
                                <img
                                  src={imgUrl}
                                  alt={item.nameVi}
                                  className="w-11 h-11 rounded-lg object-cover shrink-0 border border-light-outline-variant"
                                />
                              )}
                              <div>
                                <span className="font-title text-title-sm text-light-on-surface block">{item.nameVi}</span>
                                <span className="text-body-sm text-light-on-surface-variant font-normal">
                                  {categoryNames.get(item.categoryId)}
                                </span>
                              </div>
                            </div>
                          </th>
                          <td className="px-4 py-3 font-mono text-mono-md text-light-primary tabular-nums whitespace-nowrap">
                            {formatVnd(item.priceExact ?? item.price)}
                          </td>
                          <td className="px-4 py-3 whitespace-nowrap">
                            <MenuAvailabilityBadge item={item} />
                          </td>
                          <td className="px-4 py-3 text-body-sm whitespace-nowrap">
                            {item.visible ? 'Đang hiện' : 'Đang ẩn'}
                          </td>
                          <td className="px-4 py-3 text-right whitespace-nowrap">
                            <div className="inline-flex flex-wrap gap-1.5 justify-end">
                              <button
                                type="button"
                                className="px-3 py-1 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                                disabled={busy || !!editor}
                                aria-label={`Sửa món ${item.nameVi}`}
                                onClick={() => openEditor({ type: 'item', item })}
                              >
                                Sửa
                              </button>
                              <button
                                type="button"
                                className="px-3 py-1 rounded-lg border border-light-outline-variant bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                                disabled={busy || !!editor}
                                aria-label={`${item.visible ? 'Ẩn' : 'Hiện'} món ${item.nameVi}`}
                                onClick={() =>
                                  void mutate(
                                    () => updateMenuVisibility(item.id, !item.visible),
                                    item.visible ? 'Đã ẩn món.' : 'Đã hiện món.',
                                  )
                                }
                              >
                                {item.visible ? 'Ẩn' : 'Hiện'}
                              </button>
                              <button
                                type="button"
                                className="px-3 py-1 rounded-lg border border-light-error/50 text-light-error bg-white font-label text-label-sm cursor-pointer disabled:opacity-50"
                                disabled={busy || !!editor}
                                aria-label={`Xóa món ${item.nameVi}`}
                                onClick={() => remove({ type: 'item', item })}
                              >
                                Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  )
}
