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
  code: string
  /** Quem da casa está dando o presente (uma pessoa do convite). */
  guestId: string
  website?: string
  /** Chave da tentativa: reenvio da mesma tentativa é idempotente. */
  idempotencyKey?: string
}

export type ReserveResult =
  | { ok: true }
  | { ok: false; reason: 'conflict' | 'invalid' | 'forbidden' | 'not_going' | 'rate_limited' | 'error' }

export type RsvpInput = {
  code: string
  going: boolean
  repName?: string
  /** `phone`: WhatsApp sem máscara e com 55, ou null. */
  companions: { id?: string; name: string; phone: string | null }[]
  /** Ao recusar com presentes: devolver (true) ou manter (false). */
  releaseGifts?: boolean
  consent?: boolean
  website?: string
}

export type RsvpResult =
  | { ok: true }
  | { ok: false; reason: 'invalid' | 'forbidden' | 'too_many' | 'rate_limited' | 'error' }
  /** Quem recusa tem presentes e o servidor ainda precisa saber se mantém ou devolve. */
  | { ok: false; reason: 'gifts_decision'; count: number }

export type InviteKind = 'person' | 'family'
export type Rsvp = 'pending' | 'going' | 'declined'

/** Uma pessoa do convite: o representante (quem recebeu o link) ou um acompanhante. */
export type Guest = { id: string; name: string; phone: string | null; isRep: boolean }

/** Presente escolhido por este convite (reserva ativa) e quem o dá. */
export type Gift = { reservationId: string; itemId: string; title: string; guestId: string | null; guestName: string }

/** Tudo o que a tela do convidado sabe do próprio convite (`invite_state`). */
export type InviteState = {
  kind: InviteKind
  label: string
  rsvp: Rsvp
  phone: string | null
  /** Acompanhantes permitidos: 1 (pessoa) ou 5 (família). */
  maxExtra: number
  /** Quantas vezes a resposta virou entre "vou" e "não vou". */
  changes: number
  guests: Guest[]
  gifts: Gift[]
}
