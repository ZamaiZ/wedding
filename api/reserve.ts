import type { VercelRequest, VercelResponse } from '@vercel/node'
import { reservationSchema } from '../src/lib/schemas.js'
import type { ReserveResult } from '../src/types.js'
import { rateLimit } from './_lib/ratelimit.js'
import { serviceClient } from './_lib/supabase.js'

export type ReserveArgs = { itemId: string; name: string; phone: string; email: string | null; key: string | null }
export type ReserveDeps = {
  rateLimit: (key: string, limit: number, windowSeconds: number) => Promise<boolean>
  /** O código é de um convite que existe? Só quem chegou por um link válido pode reservar. */
  inviteExists: (code: string) => Promise<boolean>
  reserve: (args: ReserveArgs) => Promise<'ok' | 'conflict'>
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
  const { itemId, name, phone, email, code, idempotencyKey } = parsed.data

  if (!(await deps.rateLimit(`reserve:${ip}`, 5, 3600))) return fail(429, 'rate_limited')

  try {
    if (!(await deps.inviteExists(code))) return fail(403, 'forbidden')
    const result = await deps.reserve({ itemId, name, phone, email, key: idempotencyKey ?? null })
    return result === 'ok' ? { status: 200, body: { ok: true } } : fail(409, 'conflict')
  } catch {
    return fail(500, 'error')
  }
}

const realDeps: ReserveDeps = {
  rateLimit,
  inviteExists: async (code) => {
    const { data, error } = await serviceClient().from('invites').select('id').eq('code', code).maybeSingle()
    if (error) throw error
    return data !== null
  },
  reserve: async ({ itemId, name, phone, email, key }) => {
    const { data, error } = await serviceClient().rpc('reserve_item', {
      p_item_id: itemId,
      p_name: name,
      p_phone: phone,
      p_email: email,
      p_key: key,
    })
    if (error) throw error
    return data === 'ok' ? 'ok' : 'conflict'
  },
}

function clientIp(req: VercelRequest): string {
  const fwd = req.headers['x-forwarded-for']
  const first = (Array.isArray(fwd) ? fwd[0] : fwd)?.split(',')[0]?.trim()
  return first || (req.headers['x-real-ip'] as string | undefined) || req.socket?.remoteAddress || 'unknown'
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
