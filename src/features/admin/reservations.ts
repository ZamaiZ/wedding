import { formatPhoneBR } from '../../lib/phone'

export type Reservation = {
  id: string
  item_id: string
  guest_name: string
  guest_phone: string | null
  guest_email: string | null
  created_at: string
  released_at: string | null
  invites: { label: string } | { label: string }[] | null
  invite_guests: { name: string } | { name: string }[] | null
  items: ItemRef | ItemRef[] | null
}
type ItemRef = { title: string; images: string[]; price_cents: number | null }

export const RESERVATION_SELECT = 'id,item_id,guest_name,guest_phone,guest_email,created_at,released_at,items(title,images,price_cents),invites(label),invite_guests(name)'

export const one = <T,>(v: T | T[] | null): T | undefined => (Array.isArray(v) ? v[0] : (v ?? undefined))
export const titleOf = (r: Reservation) => one(r.items)?.title ?? 'Item removido'
export const coverOf = (r: Reservation) => one(r.items)?.images?.[0]
export const priceOf = (r: Reservation) => one(r.items)?.price_cents ?? null
/** Quem deu o presente hoje: a pessoa do convite (se ela saiu, o nome guardado na reserva). */
export const giverOf = (r: Reservation) => one(r.invite_guests)?.name ?? r.guest_name
export const inviteOf = (r: Reservation) => one(r.invites)?.label ?? 'sem convite'
export const phoneOf = (r: Reservation) => (r.guest_phone ? formatPhoneBR(r.guest_phone) : null)
export const when = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })

export function ago(iso: string) {
  const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000))
  if (min < 1) return 'agora'
  if (min < 60) return `há ${min} min`
  const h = Math.round(min / 60)
  if (h < 24) return `há ${h} h`
  const d = Math.round(h / 24)
  if (d === 1) return 'ontem'
  return d < 30 ? `há ${d} dias` : new Date(iso).toLocaleDateString('pt-BR', { dateStyle: 'medium' })
}

export function nameInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  return ((parts[0][0] ?? '') + (parts.length > 1 ? (parts[parts.length - 1][0] ?? '') : '')).toUpperCase()
}
