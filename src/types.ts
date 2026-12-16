export type PublicItem = {
  id: string
  title: string
  description: string | null
  price_cents: number | null
  images: string[]
  video_url: string | null
}

export type SortMode = 'az' | 'price-asc' | 'price-desc'

export type ReservationInput = {
  itemId: string
  name: string
  phone: string
  email: string
  consent: true
  website?: string
}

export type ReserveResult =
  | { ok: true }
  | { ok: false; reason: 'conflict' | 'invalid' | 'rate_limited' | 'error' }

export type ExtractedItem = {
  sourceUrl: string
  status: 'ok' | 'partial' | 'failed'
  title: string | null
  description: string | null
  priceCents: number | null
  images: string[]
  videoUrl: string | null
  error?: string
}
