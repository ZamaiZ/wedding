import { z } from 'zod'
import { normalizePhoneBR } from './phone.js'

// A CSP do site proíbe eval; sem isso o zod tenta `new Function` e gera um aviso de violação a cada carga.
z.config({ jitless: true })

export const reservationSchema = z.object({
  itemId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  /** Opcional: vazio vira null. Preenchido, precisa ser um e-mail válido. */
  email: z
    .string()
    .trim()
    .toLowerCase()
    .max(254)
    .refine((v) => v === '' || z.email().safeParse(v).success)
    .transform((v) => v || null),
  phone: z
    .string()
    .transform((v, ctx) => {
      const n = normalizePhoneBR(v)
      if (!n) ctx.addIssue({ code: 'custom', message: 'Telefone inválido' })
      return n ?? ''
    }),
  /** Código do convite do link (/c/<código>): só quem chegou por um link válido pode reservar. */
  code: z.string().regex(/^[a-z0-9]{6,32}$/),
  /** Chave da tentativa (uma por formulário aberto): reenviar a mesma tentativa nunca duplica nem acusa conflito falso. */
  idempotencyKey: z.string().uuid().optional(),
  consent: z.literal(true),
  website: z.string().max(0).optional(),
})

export type ReservationParsed = z.infer<typeof reservationSchema>
