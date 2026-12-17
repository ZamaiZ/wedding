export type PublicItem = {
  id: string
  title: string
  description: string | null
  price_cents: number | null
  images: string[]
  video_url: string | null
  /** Link de referência (loja do produto), opcional. */
  source_url: string | null
}

export type SortMode = 'az' | 'price-asc' | 'price-desc'

export type ReservationInput = {
  itemId: string
  name: string
  phone: string
  email: string
  code: string
  consent: true
  website?: string
}

export type ReserveResult =
  | { ok: true }
  | { ok: false; reason: 'conflict' | 'invalid' | 'forbidden' | 'rate_limited' | 'error' }
