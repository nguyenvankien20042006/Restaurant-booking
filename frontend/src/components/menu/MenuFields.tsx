import { useId } from 'react'
import './MenuPages.css'
import type { MenuAllergen, MenuItem } from '../../types/api'
import { allergenLabels, availabilityLabels } from '../../utils/menu'

export function AllergenFields({ title, name, values = [], disabled }: {
  title: string
  name: string
  values?: MenuAllergen[]
  disabled?: boolean
}) {
  return (
    <fieldset className="menu-allergens" disabled={disabled}>
      <legend>{title}</legend>
      <div className="menu-checks">
        {(Object.keys(allergenLabels) as MenuAllergen[]).map((code) => (
          <label key={code}>
            <input type="checkbox" name={name} value={code} defaultChecked={values.includes(code)} />
            {allergenLabels[code]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function MenuAvailabilityBadge({ item }: { item: MenuItem }) {
  return <span className="account-badge menu-availability" data-status={item.availability}>
    {availabilityLabels[item.availability]}
  </span>
}

export function MenuLoadError({ error, retry }: { error: string; retry: () => void }) {
  const id = useId()
  return <div>
    <p role="alert" id={id} className="account-feedback" data-tone="error">{error}</p>
    <button type="button" className="account-button" aria-describedby={id} onClick={retry}>Tải lại</button>
  </div>
}
