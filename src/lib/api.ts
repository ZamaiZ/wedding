import type { ReservationInput, ReserveResult } from '../types'

/** Envia a reserva para a função serverless (rate limit e RPC atômica ficam no servidor). */
export async function reserveItem(input: ReservationInput): Promise<ReserveResult> {
  try {
    const res = await fetch('/api/reserve', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
    const data = (await res.json()) as ReserveResult
    return typeof data === 'object' && data && 'ok' in data ? data : { ok: false, reason: 'error' }
  } catch {
    return { ok: false, reason: 'error' }
  }
}
