import { useId } from 'react'
import type { MenuAllergen, MenuItem } from '../../types/api'
import { allergenLabels, availabilityLabels } from '../../utils/menu'

export function AllergenFields({ title, name, values = [], disabled }: {
  title: string
  name: string
  values?: MenuAllergen[]
  disabled?: boolean
}) {
  return (
    <fieldset className="rounded-xl border border-[#E2D6C3] bg-light-surface-container-low p-3" disabled={disabled}>
      <legend className="font-label text-label-sm px-1 text-light-on-surface">{title}</legend>
      <div className="flex flex-wrap gap-3">
        {(Object.keys(allergenLabels) as MenuAllergen[]).map((code) => (
          <label key={code} className="inline-flex items-center gap-1.5 text-body-sm cursor-pointer">
            <input
              type="checkbox"
              name={name}
              value={code}
              defaultChecked={values.includes(code)}
              className="rounded border-light-outline-variant text-light-primary"
            />
            {allergenLabels[code]}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function MenuAvailabilityBadge({ item }: { item: MenuItem }) {
  const isAvailable = item.availability === 'AVAILABLE'
  return (
    <span
      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm inline-flex items-center ${
        isAvailable
          ? 'bg-success-container text-on-success-container'
          : 'bg-light-error-container text-light-on-error-container'
      }`}
      data-status={item.availability}
    >
      {availabilityLabels[item.availability]}
    </span>
  )
}

export function MenuLoadError({ error, retry }: { error: string; retry: () => void }) {
  const id = useId()
  return (
    <div className="bg-white/95 border border-[#E2D6C3] rounded-2xl p-gutter-md flex flex-col items-start gap-2">
      <p role="alert" id={id} className="text-body-md text-light-error font-label m-0">{error}</p>
      <button
        type="button"
        className="min-h-[40px] px-4 py-1.5 rounded-xl border border-light-outline-variant bg-white font-label text-label-md cursor-pointer"
        aria-describedby={id}
        onClick={retry}
      >
        Tải lại
      </button>
    </div>
  )
}
