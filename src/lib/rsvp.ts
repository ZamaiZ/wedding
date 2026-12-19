import { siteConfig } from '../config/site'
import type { Guest, InviteKind, InviteState, Rsvp } from '../types'
import { inviteWhatsapp } from './phone'

/** Acompanhantes permitidos por tipo de convite (o representante não conta). */
export const MAX_EXTRA: Record<InviteKind, number> = { person: 1, family: 5 }

/** Linha do formulário: o telefone fica mascarado, como o convidado digitou. `id` só existe para quem já está salvo. */
export type CompanionDraft = { id?: string; name: string; phone: string }
/** O que vai para o servidor: telefone sem máscara, com 55, ou null. */
export type CompanionPayload = { id?: string; name: string; phone: string | null }

const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

export type CompanionsCheck =
  | { ok: true; value: CompanionPayload[] }
  | { ok: false; tooMany: boolean; errors: Record<number, 'name' | 'phone'> }

/** Confere nome (2 a 100 letras) e telefone (opcional, celular com DDD) de cada acompanhante e o limite do tipo de convite. */
export function validateCompanions(drafts: CompanionDraft[], kind: InviteKind): CompanionsCheck {
  const errors: Record<number, 'name' | 'phone'> = {}
  const value: CompanionPayload[] = []
  drafts.forEach((d, i) => {
    const name = clean(d.name)
    if (name.length < 2 || name.length > 100) {
      errors[i] = 'name'
      return
    }
    let phone: string | null = null
    if (d.phone.trim() !== '') {
      phone = inviteWhatsapp(d.phone)
      if (!phone) {
        errors[i] = 'phone'
        return
      }
    }
    value.push(d.id ? { id: d.id, name, phone } : { name, phone })
  })
  const tooMany = drafts.length > MAX_EXTRA[kind]
  return tooMany || Object.keys(errors).length > 0 ? { ok: false, tooMany, errors } : { ok: true, value }
}

/** Pessoas que vão: o representante mais os acompanhantes; 0 enquanto não confirmou ou se recusou. */
export function headcount(s: { rsvp: Rsvp; guests: readonly unknown[] }): number {
  return s.rsvp === 'going' ? s.guests.length : 0
}

/** Quem aparece marcado por padrão em "Quem está dando este presente?": o representante. */
export function defaultGiver(guests: Guest[]): string | null {
  return guests.find((g) => g.isRep)?.id ?? null
}

/** Selo do painel para a resposta de um convite. `changed` = já mudou de ideia pelo menos uma vez. */
export function rsvpBadge(s: Pick<InviteState, 'rsvp' | 'changes'>): { label: string; tone: 'wait' | 'ok' | 'no'; changed: boolean } {
  const t = siteConfig.rsvp.badge
  const changed = s.changes > 0
  if (s.rsvp === 'going') return { label: t.going, tone: 'ok', changed }
  if (s.rsvp === 'declined') return { label: t.declined, tone: 'no', changed }
  return { label: t.pending, tone: 'wait', changed }
}

/** Quem pode aparecer como "quem está dando este presente": o representante primeiro, depois os acompanhantes na ordem. */
export function giverOptions(guests: Guest[]): { id: string; name: string }[] {
  const rep = guests.filter((g) => g.isRep)
  const others = guests.filter((g) => !g.isRep)
  return [...rep, ...others].map((g) => ({ id: g.id, name: g.name }))
}
