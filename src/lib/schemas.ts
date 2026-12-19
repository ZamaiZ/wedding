import { z } from 'zod'
import type { InviteState } from '../types.js'

// A CSP do site proíbe eval; sem isso o zod tenta `new Function` e gera um aviso de violação a cada carga.
z.config({ jitless: true })

const CODE = /^[a-z0-9]{6,32}$/
/** WhatsApp guardado sem máscara e com o 55 do Brasil (mesmo formato de `invites.phone`). */
const WHATSAPP = /^55[1-9][0-9]9[0-9]{8}$/
/** Nome de pessoa: espaços colapsados e aparados, de 2 a 100 caracteres. */
const personName = z
  .string()
  .transform((v) => v.replace(/\s+/g, ' ').trim())
  .pipe(z.string().min(2).max(100))

/**
 * Reserva de presente: só quem chegou por um link válido (`code`) e já confirmou presença pode reservar,
 * em nome de uma pessoa do próprio convite (`guestId`). Nome e telefone saem do cadastro da pessoa.
 */
export const reservationSchema = z.object({
  itemId: z.uuid(),
  code: z.string().regex(CODE),
  guestId: z.uuid(),
  /** Chave da tentativa (uma por formulário aberto): reenviar a mesma tentativa nunca duplica nem acusa conflito falso. */
  idempotencyKey: z.uuid().optional(),
  website: z.string().max(0).optional(),
})

/** Resposta de presença. Quem vai precisa aceitar o aviso de privacidade; quem não vai pode responder direto. */
export const rsvpSchema = z
  .object({
    code: z.string().regex(CODE),
    going: z.boolean(),
    /** Nome do representante: só o convite de família pergunta (o de pessoa usa o texto do convite). */
    repName: personName.optional(),
    companions: z.array(z.object({ id: z.uuid().optional(), name: personName, phone: z.string().regex(WHATSAPP).nullable() })).max(5).default([]),
    /** Ao recusar com presentes: devolver (true) ou manter (false). Sem decisão, o servidor pergunta. */
    releaseGifts: z.boolean().optional(),
    consent: z.boolean().optional(),
    website: z.string().max(0).optional(),
  })
  .refine((v) => !v.going || v.consent === true, { path: ['consent'], message: 'consent_required' })

export type ReservationParsed = z.infer<typeof reservationSchema>
export type RsvpParsed = z.infer<typeof rsvpSchema>

/** Resposta de `invite_state`: o que a tela do convidado sabe do próprio convite. */
const inviteStateSchema = z.object({
  kind: z.enum(['person', 'family']),
  label: z.string(),
  rsvp: z.enum(['pending', 'going', 'declined']),
  phone: z.string().nullable(),
  maxExtra: z.number().int().min(0),
  changes: z.number().int().min(0),
  guests: z.array(z.object({ id: z.string(), name: z.string(), phone: z.string().nullable(), isRep: z.boolean() })),
  gifts: z.array(z.object({ reservationId: z.string(), itemId: z.string(), title: z.string(), guestId: z.string().nullable(), guestName: z.string() })),
})

/** `null` para qualquer coisa que não seja um estado de convite válido. */
export function parseInviteState(data: unknown): InviteState | null {
  const r = inviteStateSchema.safeParse(data)
  return r.success ? r.data : null
}
