import type { VercelRequest, VercelResponse } from '@vercel/node'
import { reservationSchema } from '../src/lib/schemas.js'
import type { ReserveResult } from '../src/types.js'
import { clientIp } from './_lib/ip.js'
import { rateLimit } from './_lib/ratelimit.js'
import { serviceClient } from './_lib/supabase.js'

export type ReserveArgs = { itemId: string; code: string; guestId: string; key: string | null }
export type ReserveDeps = {
  rateLimit: (key: string, limit: number, windowSeconds: number) => Promise<boolean>
  /** O banco confere o convite, a presença ("vou") e se a pessoa é do convite; devolve o resultado. */
  reserve: (args: ReserveArgs) => Promise<'ok' | 'conflict' | 'not_going' | 'forbidden'>
}

type Out = { status: number; body: ReserveResult }
const fail = (status: number, reason: Extract<ReserveResult, { ok: false }>['reason']): Out => ({ status, body: { ok: false, reason } })

export async function handleReserve(input: unknown, ctx: { ip: string; deps: ReserveDeps }): Promise<Out> {
  const { deps, ip } = ctx
  // Honeypot: bot recebe "sucesso" e nada é gravado.
  if (input && typeof input === 'object' && typeof (input as { website?: unknown }).website === 'string' && (input as { website: string }).website !== '') {
    return { status: 200, body: { ok: true } }
  }
  const parsed = reservationSchema.safeParse(input)
  if (!parsed.success) return fail(400, 'invalid')
  const { itemId, code, guestId, idempotencyKey } = parsed.data

  if (!(await deps.rateLimit(`reserve:${ip}`, 5, 3600))) return fail(429, 'rate_limited')

  try {
    const result = await deps.reserve({ itemId, code, guestId, key: idempotencyKey ?? null })
    if (result === 'ok') return { status: 200, body: { ok: true } }
    if (result === 'conflict') return fail(409, 'conflict')
    return fail(403, result)
  } catch {
    return fail(500, 'error')
  }
}

const realDeps: ReserveDeps = {
  rateLimit,
  reserve: async ({ itemId, code, guestId, key }) => {
    const { data, error } = await serviceClient().rpc('reserve_item', {
      p_item_id: itemId,
      p_code: code,
      p_guest_id: guestId,
      p_key: key,
    })
    if (error) throw error
    return data === 'ok' || data === 'not_going' || data === 'forbidden' ? data : 'conflict'
  },
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ ok: false, reason: 'error' })
  }
  try {
    const r = await handleReserve(req.body, { ip: clientIp(req), deps: realDeps })
    return res.status(r.status).json(r.body)
  } catch {
    return res.status(500).json({ ok: false, reason: 'error' })
  }
}
