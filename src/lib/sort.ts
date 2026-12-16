import type { PublicItem, SortMode } from '../types'

const collator = new Intl.Collator('pt-BR', { sensitivity: 'base' })
const byTitle = (a: PublicItem, b: PublicItem) => collator.compare(a.title, b.title)

export function sortItems(items: PublicItem[], mode: SortMode): PublicItem[] {
  const copy = [...items]
  if (mode === 'az') return copy.sort(byTitle)
  const dir = mode === 'price-asc' ? 1 : -1
  return copy.sort((a, b) => {
    if (a.price_cents == null && b.price_cents == null) return byTitle(a, b)
    if (a.price_cents == null) return 1
    if (b.price_cents == null) return -1
    return dir * (a.price_cents - b.price_cents) || byTitle(a, b)
  })
}
