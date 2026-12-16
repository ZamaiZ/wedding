import type { SortMode } from '../../types'

const OPTIONS: Array<{ value: SortMode; label: string }> = [
  { value: 'az', label: 'A–Z' },
  { value: 'price-asc', label: 'Menor preço' },
  { value: 'price-desc', label: 'Maior preço' },
]

export function SortSelect({ value, onChange }: { value: SortMode; onChange: (m: SortMode) => void }) {
  return (
    <label className="sort">
      <span>Ordenar por</span>
      <select value={value} onChange={(e) => onChange(e.target.value as SortMode)}>
        {OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  )
}
