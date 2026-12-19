import { useEffect, useState } from 'react'
import { deleteMenuCategory, deleteMenuItem, listAdminCategories, listAdminItems, saveMenuCategory,
  saveMenuItem, updateMenuVisibility } from '../api/menuApi'
import { AccountFeedback } from '../components/account/AccountFields'
import { CategoryForm, ItemForm } from '../components/menu/AdminMenuForms'
import { MenuAvailabilityBadge, MenuLoadError } from '../components/menu/MenuFields'
import type { MenuCategory, MenuItem } from '../types/api'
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
      }, (cause: unknown) => {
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
    <section className="menu-page" aria-labelledby="admin-menu-title">
      <h1 id="admin-menu-title">Quản trị thực đơn</h1>
      <AccountFeedback message={message} />
      {!editor && <AccountFeedback error={error} />}
      {loadError && <MenuLoadError error={loadError} retry={reload} />}
      {!menu && !loadError && <p role="status">Đang tải dữ liệu thực đơn…</p>}
      {menu && (
        <div className="menu-management">
          <section className="account-card" aria-labelledby="category-management-title">
            <div className="menu-section-heading">
              <h2 id="category-management-title">Danh mục</h2>
              <button type="button" className="account-button account-button--primary" disabled={busy || !!editor}
                onClick={() => openEditor({ type: 'category' })}>Thêm danh mục</button>
            </div>
            {editor?.type === 'category' && (
              <>
                <CategoryForm key={editor.category?.id ?? 'new'} category={editor.category} busy={busy}
                  cancel={() => openEditor(null)} save={(data) => void mutate(
                    () => saveMenuCategory(data, editor.category?.id), 'Đã lưu danh mục.', true)} />
                <AccountFeedback error={error} />
              </>
            )}
            {!menu.categories.length && <p>Chưa có danh mục.</p>}
            {!!menu.categories.length && (
              <div className="account-table-wrap" tabIndex={0} role="region" aria-labelledby="category-management-title">
                <table className="account-table" aria-labelledby="category-management-title">
                  <thead><tr><th scope="col">Danh mục</th><th scope="col">Thứ tự</th>
                    <th scope="col">Trạng thái</th><th scope="col">Thao tác</th></tr></thead>
                  <tbody>
                    {menu.categories.map((category) => (
                      <tr key={category.id}>
                        <th scope="row">{category.name}
                          {category.description && <span className="account-table-email">{category.description}</span>}
                        </th>
                        <td>{category.sortOrder}</td>
                        <td>{category.active ? 'Hoạt động' : 'Ngừng hoạt động'}</td>
                        <td><div className="account-actions">
                          <button type="button" className="account-button" disabled={busy || !!editor}
                            aria-label={`Sửa danh mục ${category.name}`}
                            onClick={() => openEditor({ type: 'category', category })}>Sửa</button>
                          <button type="button" className="account-button" disabled={busy || !!editor}
                            aria-label={`Xóa danh mục ${category.name}`}
                            onClick={() => remove({ type: 'category', category })}>Xóa</button>
                        </div></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
          <section className="account-card" aria-labelledby="item-management-title">
            <div className="menu-section-heading">
              <h2 id="item-management-title">Món ăn</h2>
              <button type="button" className="account-button account-button--primary"
                disabled={busy || !!editor || !menu.categories.length}
                onClick={() => openEditor({ type: 'item' })}>Thêm món</button>
            </div>
            {!menu.categories.length && <p>Tạo danh mục trước khi thêm món.</p>}
            {editor?.type === 'item' && (
              <>
                <ItemForm key={editor.item?.id ?? 'new'} item={editor.item} categories={menu.categories} busy={busy}
                  cancel={() => openEditor(null)} save={(data) => void mutate(
                    () => saveMenuItem(data, editor.item?.id), 'Đã lưu món.', true)} />
                <AccountFeedback error={error} />
              </>
            )}
            {!menu.items.length && <p>Chưa có món.</p>}
            {!!menu.items.length && (
              <div className="account-table-wrap" tabIndex={0} role="region" aria-labelledby="item-management-title">
                <table className="account-table" aria-labelledby="item-management-title">
                  <thead><tr><th scope="col">Món</th><th scope="col">Giá</th><th scope="col">Phục vụ</th>
                    <th scope="col">Hiển thị</th><th scope="col">Thao tác</th></tr></thead>
                  <tbody>
                    {menu.items.map((item) => (
                      <tr key={item.id}>
                        <th scope="row">{item.nameVi}
                          <span className="account-table-email">{categoryNames.get(item.categoryId)}</span>
                        </th>
                        <td>{formatVnd(item.priceExact ?? item.price)}</td>
                        <td><MenuAvailabilityBadge item={item} /></td>
                        <td>{item.visible ? 'Đang hiện' : 'Đang ẩn'}</td>
                        <td><div className="account-actions">
                          <button type="button" className="account-button" disabled={busy || !!editor}
                            aria-label={`Sửa món ${item.nameVi}`}
                            onClick={() => openEditor({ type: 'item', item })}>Sửa</button>
                          <button type="button" className="account-button" disabled={busy || !!editor}
                            aria-label={`${item.visible ? 'Ẩn' : 'Hiện'} món ${item.nameVi}`}
                            onClick={() => void mutate(() => updateMenuVisibility(item.id, !item.visible),
                              item.visible ? 'Đã ẩn món.' : 'Đã hiện món.')}>{item.visible ? 'Ẩn' : 'Hiện'}</button>
                          <button type="button" className="account-button" disabled={busy || !!editor}
                            aria-label={`Xóa món ${item.nameVi}`} onClick={() => remove({ type: 'item', item })}>Xóa</button>
                        </div></td>
                      </tr>
                    ))}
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
