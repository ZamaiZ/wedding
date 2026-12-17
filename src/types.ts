export type PublicItem = {
  id: string
  title: string
  description: string | null
  /** Posição na ordem de preço (menor = mais barato); o valor em si não é exposto. */
  price_rank: number | null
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
  /** Chave da tentativa: reenvio da mesma tentativa é idempotente. */
  idempotencyKey?: string
}

export type ReserveResult =
  | { ok: true }
  | { ok: false; reason: 'conflict' | 'invalid' | 'forbidden' | 'rate_limited' | 'error' }
