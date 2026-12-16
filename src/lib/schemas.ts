import { z } from 'zod'
import { normalizePhoneBR } from './phone.js'

// A CSP do site proíbe eval; sem isso o zod tenta `new Function` e gera um aviso de violação a cada carga.
z.config({ jitless: true })

export const reservationSchema = z.object({
  itemId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().max(254).email(),
  phone: z
    .string()
    .transform((v, ctx) => {
      const n = normalizePhoneBR(v)
      if (!n) ctx.addIssue({ code: 'custom', message: 'Telefone inválido' })
      return n ?? ''
    }),
  consent: z.literal(true),
  website: z.string().max(0).optional(),
})

export type ReservationParsed = z.infer<typeof reservationSchema>
