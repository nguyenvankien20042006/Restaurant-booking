import { useState } from 'react'
import type { FormEvent } from 'react'
import type { CategoryWrite, ItemWrite } from '../../api/menuApi'
import type { MenuAllergen, MenuCategory, MenuItem } from '../../types/api'
import { readMenuCopy } from '../../utils/menu'
import { AccountFeedback, AccountField } from '../account/AccountFields'
import { AllergenFields } from './MenuFields'

type FormControls = { busy: boolean; cancel: () => void }

function FormActions({ busy, cancel }: FormControls) {
  return (
    <div className="account-actions">
      <button type="submit" className="account-button account-button--primary" disabled={busy}>
        {busy ? 'Đang lưu…' : 'Lưu'}
      </button>
      <button type="button" className="account-button" disabled={busy} onClick={cancel}>Hủy</button>
    </div>
  )
}

export function CategoryForm({ category, busy, cancel, save }: FormControls & {
  category?: MenuCategory
  save: (data: CategoryWrite) => void
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    save({
      name: String(data.get('name')).trim(),
      description: String(data.get('description')).trim() || null,
      sortOrder: Number(data.get('sortOrder')),
      active: data.has('active'),
    })
  }

  return (
    <form className="account-form menu-editor" onSubmit={submit} aria-labelledby="category-form-title">
      <h3 id="category-form-title">{category ? 'Sửa danh mục' : 'Thêm danh mục'}</h3>
      <fieldset className="menu-editor-fields" disabled={busy}>
        <AccountField label="Tên danh mục" name="name" required maxLength={255} defaultValue={category?.name} />
        <AccountField label="Thứ tự" name="sortOrder" type="number" step="1" required
          min="-2147483648" max="2147483647" defaultValue={category?.sortOrder ?? 0} />
        <label className="account-field menu-field-wide">
          <span>Mô tả</span>
          <textarea name="description" rows={2} maxLength={1000} defaultValue={category?.description ?? ''} />
        </label>
        <label className="menu-check">
          <input type="checkbox" name="active" defaultChecked={category?.active ?? true} /> Danh mục hoạt động
        </label>
      </fieldset>
      <FormActions busy={busy} cancel={cancel} />
    </form>
  )
}

export function ItemForm({ item, categories, busy, cancel, save }: FormControls & {
  item?: MenuItem
  categories: MenuCategory[]
  save: (data: ItemWrite) => void
}) {
  const [allergensDeclared, setAllergensDeclared] = useState(item?.allergensDeclared ?? false)
  const [error, setError] = useState('')

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const price = String(data.get('price')).trim().replace(',', '.')
    if (!/^\d{1,15}(?:\.\d{1,4})?$/.test(price) || Number(price) <= 0) {
      setError('Giá phải lớn hơn 0, có tối đa 15 chữ số nguyên và 4 chữ số thập phân.')
      return
    }
    const imageUrl = String(data.get('imageUrl')).trim()
    if (imageUrl) {
      const url = URL.parse(imageUrl)
      if (!url || url.protocol !== 'https:' || url.username || url.password) {
        setError('Đường dẫn ảnh phải là URL HTTPS tuyệt đối và không chứa thông tin đăng nhập.')
        return
      }
    }
    setError('')
    save({
      categoryId: Number(data.get('categoryId')),
      nameVi: String(data.get('nameVi')).trim(),
      nameEn: String(data.get('nameEn')).trim() || null,
      ...readMenuCopy(data),
      price,
      imageUrl: imageUrl || null,
      spicyLevel: Number(data.get('spicyLevel')),
      servingSize: Number(data.get('servingSize')),
      vegetarian: data.has('vegetarian'),
      allergensDeclared,
      allergens: allergensDeclared ? data.getAll('allergens') as MenuAllergen[] : [],
    })
  }

  return (
    <form className="account-form menu-editor" onSubmit={submit} aria-labelledby="item-form-title">
      <h3 id="item-form-title">{item ? 'Sửa món' : 'Thêm món'}</h3>
      <fieldset className="menu-editor-fields" disabled={busy}>
        <AccountField label="Tên tiếng Việt" name="nameVi" required maxLength={255} defaultValue={item?.nameVi} />
        <AccountField label="Tên tiếng Anh" name="nameEn" maxLength={255} defaultValue={item?.nameEn ?? ''} />
        <label className="account-field">
          <span>Mô tả (VI)</span>
          <textarea name="description" rows={3} maxLength={400} defaultValue={item?.description ?? ''} />
        </label>
        <label className="account-field">
          <span>Mô tả (EN)</span>
          <textarea name="descriptionEn" rows={3} maxLength={400} defaultValue={item?.descriptionEn ?? ''} />
        </label>
        <label className="account-field menu-field-wide">
          <span>Từ khóa gợi ý AI (tags)</span>
          <input name="tags" maxLength={255} defaultValue={item?.tags ?? ''} aria-describedby="menu-tags-hint" />
          <small id="menu-tags-hint">Phân cách bằng dấu phẩy, ví dụ am-bung,chay,tre-nho-thich</small>
        </label>
        <label className="account-field">
          <span>Danh mục</span>
          <select name="categoryId" required defaultValue={item?.categoryId ?? ''}>
            <option value="" disabled>Chọn danh mục</option>
            {categories.map((category) => (
              <option value={category.id} key={category.id}>{category.name}{!category.active && ' (ngừng hoạt động)'}</option>
            ))}
          </select>
        </label>
        <AccountField label="Giá (VND)" name="price" inputMode="decimal" required defaultValue={item?.priceExact ?? item?.price} />
        <AccountField label="Khẩu phần (người)" name="servingSize" type="number" step="1" required
          min="1" max="20" defaultValue={item?.servingSize ?? 1} />
        <AccountField label="Độ cay (0–3)" name="spicyLevel" type="number" step="1" required
          min="0" max="3" defaultValue={item?.spicyLevel ?? 0} />
        <AccountField label="Đường dẫn ảnh HTTPS" name="imageUrl" type="url"
          maxLength={500} defaultValue={item?.imageUrl ?? ''} />
        <label className="menu-check">
          <input type="checkbox" name="vegetarian" defaultChecked={item?.vegetarian} /> Món chay
        </label>
        <label className="menu-check menu-field-wide">
          <input type="checkbox" checked={allergensDeclared}
            onChange={(event) => setAllergensDeclared(event.target.checked)} /> Đã khai báo dị ứng
        </label>
        <div className="menu-field-wide">
          <AllergenFields title="Chất gây dị ứng có trong món" name="allergens"
            values={item?.allergens ?? []} disabled={!allergensDeclared} />
        </div>
      </fieldset>
      <AccountFeedback error={error} />
      <FormActions busy={busy} cancel={cancel} />
    </form>
  )
}
