import type { VercelRequest, VercelResponse } from '@vercel/node'
import { rsvpSchema } from '../src/lib/schemas.js'
import type { RsvpResult } from '../src/types.js'
import { clientIp } from './_lib/ip.js'
import { rateLimit } from './_lib/ratelimit.js'
import { serviceClient } from './_lib/supabase.js'

export type RsvpArgs = {
  code: string
  going: boolean
  repName: string | null
  companions: { id?: string; name: string; phone: string | null }[]
  /** null = o convidado ainda não decidiu o destino dos presentes. */
  releaseGifts: boolean | null
}
export type RsvpOutcome =
  | { status: 'ok' | 'invalid_invite' | 'too_many' | 'invalid' }
  | { status: 'gifts_decision'; count: number }
export type RsvpDeps = {
  rateLimit: (key: string, limit: number, windowSeconds: number) => Promise<boolean>
  submit: (args: RsvpArgs) => Promise<RsvpOutcome>
}

type Out = { status: number; body: RsvpResult }
const fail = (status: number, reason: 'invalid' | 'forbidden' | 'too_many' | 'rate_limited' | 'error'): Out => ({ status, body: { ok: false, reason } })

export async function handleRsvp(input: unknown, ctx: { ip: string; deps: RsvpDeps }): Promise<Out> {
  const { deps, ip } = ctx
  // Honeypot: bot recebe "sucesso" e nada é gravado.
  if (input && typeof input === 'object' && typeof (input as { website?: unknown }).website === 'string' && (input as { website: string }).website !== '') {
    return { status: 200, body: { ok: true } }
  }
  const parsed = rsvpSchema.safeParse(input)
  if (!parsed.success) return fail(400, 'invalid')
  const { code, going, repName, companions, releaseGifts } = parsed.data

  if (!(await deps.rateLimit(`rsvp:${ip}`, 20, 3600))) return fail(429, 'rate_limited')

  try {
    const out = await deps.submit({
      code,
      going,
      repName: going ? (repName ?? null) : null,
      companions: going ? companions : [],
      releaseGifts: releaseGifts ?? null,
    })
    switch (out.status) {
      case 'ok':
        return { status: 200, body: { ok: true } }
      case 'gifts_decision':
        return { status: 409, body: { ok: false, reason: 'gifts_decision', count: out.count } }
      case 'invalid_invite':
        return fail(403, 'forbidden')
      case 'too_many':
        return fail(400, 'too_many')
      default:
        return fail(400, 'invalid')
    }
  } catch {
    return fail(500, 'error')
  }
}

const realDeps: RsvpDeps = {
  rateLimit,
  submit: async ({ code, going, repName, companions, releaseGifts }) => {
    const { data, error } = await serviceClient().rpc('submit_rsvp', {
      p_code: code,
      p_going: going,
      p_rep_name: repName,
      p_companions: companions,
      p_release_gifts: releaseGifts,
    })
    if (error) throw error
    return data as RsvpOutcome
  },
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST')
    return res.status(405).json({ ok: false, reason: 'error' })
  }
  try {
    const r = await handleRsvp(req.body, { ip: clientIp(req), deps: realDeps })
    return res.status(r.status).json(r.body)
  } catch {
    return res.status(500).json({ ok: false, reason: 'error' })
  }
}
