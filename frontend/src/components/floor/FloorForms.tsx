import type { FormEvent } from 'react'
import type { AreaWrite, DiningTable, FloorArea, TableWrite } from '../../api/floorApi'
import { AccountField, AccountFeedback } from '../account/AccountFields'

type FormActions = { busy: boolean; error: string; cancel: () => void }

function FloorFormActions({ busy, error, cancel }: FormActions) {
  return (
    <>
      <AccountFeedback error={error} />
      <div className="account-actions">
        <button type="submit" className="account-button account-button--primary" disabled={busy}>Lưu</button>
        <button type="button" className="account-button" disabled={busy} onClick={cancel}>Hủy</button>
      </div>
    </>
  )
}

export function AreaForm({ area, save, ...actions }: FormActions & {
  area?: FloorArea
  save: (data: AreaWrite) => void
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save({
      name: String(form.get('name')).trim(),
      description: String(form.get('description')).trim() || null,
      sortOrder: Number(form.get('sortOrder')),
      active: form.has('active'),
    })
  }

  return (
    <form className="account-form floor-editor" aria-label={area ? 'Sửa khu vực' : 'Thêm khu vực'} onSubmit={submit}>
      <div className="floor-form-grid">
        <AccountField label="Tên khu vực" name="name" required maxLength={120} defaultValue={area?.name} />
        <AccountField label="Thứ tự" name="sortOrder" type="number" required step={1}
          min={-2147483648} max={2147483647} defaultValue={area?.sortOrder ?? 0} />
        <label className="account-field floor-wide-field">
          <span>Mô tả</span>
          <textarea name="description" rows={2} maxLength={500} defaultValue={area?.description ?? ''} />
        </label>
        <label className="floor-check">
          <input type="checkbox" name="active" defaultChecked={area?.active ?? true} /> Khu vực hoạt động
        </label>
      </div>
      <FloorFormActions {...actions} />
    </form>
  )
}

export function TableForm({ table, areas, save, ...actions }: FormActions & {
  table?: DiningTable
  areas: FloorArea[]
  save: (data: TableWrite) => void
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const positionX = form.get('positionX')
    const positionY = form.get('positionY')
    save({
      areaId: Number(form.get('areaId')),
      code: String(form.get('code')).trim(),
      capacity: Number(form.get('capacity')),
      positionX: positionX === '' ? null : Number(positionX),
      positionY: positionY === '' ? null : Number(positionY),
      note: String(form.get('note')).trim() || null,
    })
  }

  const availableAreas = areas.filter((area) => area.active || table?.status === 'INACTIVE')
  return (
    <form className="account-form floor-editor" aria-label={table ? 'Sửa bàn' : 'Thêm bàn'} onSubmit={submit}>
      <div className="floor-form-grid">
        <div className="account-field">
          <label htmlFor="admin-table-area">Khu vực</label>
          <select id="admin-table-area" name="areaId" required defaultValue={table?.areaId ?? ''}>
            <option value="">Chọn khu vực</option>
            {availableAreas.map((area) => <option key={area.id} value={area.id}>{area.name}</option>)}
          </select>
        </div>
        <AccountField label="Mã bàn" name="code" required minLength={2} maxLength={20}
          pattern={String.raw`[A-Za-z0-9\-]{2,20}`} aria-describedby="floor-code-hint" defaultValue={table?.code} />
        <AccountField label="Sức chứa" name="capacity" type="number" required min={1} max={20} step={1}
          defaultValue={table?.capacity ?? 2} />
        <p id="floor-code-hint" className="floor-field-hint floor-wide-field">Mã bàn từ 2 đến 20 ký tự, gồm chữ cái A–Z, số hoặc dấu gạch ngang.</p>
        <AccountField label="Tọa độ X" name="positionX" type="number" step={1}
          min={-2147483648} max={2147483647} defaultValue={table?.positionX ?? ''} />
        <AccountField label="Tọa độ Y" name="positionY" type="number" step={1}
          min={-2147483648} max={2147483647} defaultValue={table?.positionY ?? ''} />
        <label className="account-field floor-wide-field">
          <span>Ghi chú</span>
          <textarea name="note" rows={2} maxLength={255} defaultValue={table?.note ?? ''} />
        </label>
      </div>
      <FloorFormActions {...actions} />
    </form>
  )
}
